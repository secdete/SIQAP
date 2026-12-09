import { Server } from "socket.io";
import {
  calcPoints,
  streakBonus,
  GamePhase,
  GameSettings,
  QuestionInput,
  LeaderboardEntry,
  ServerToClientEvents,
  ClientToServerEvents,
  QUESTION_TIME_DEFAULT_SEC,
  MAX_POINTS_DEFAULT,
  LobbyUpdate,
  GamePhaseEvent,
  QuestionShow,
  QuestionTick,
  QuestionReveal,
  LeaderboardUpdate,
  GameEnd,
  PlayerFinal,
  HostMonitorUpdate,
  HostMonitorPlayer,
} from "@siqap/shared";
import { prisma } from "@siqap/db";
import { SessionStore, StoredPlayer, StoredSession, StoredAnswer } from "../store/index.js";
import { sanitizeNickname, isNicknameAllowed } from "../socket/profanity.js";

/**
 * Once the timer runs out the game keeps moving on its own: players read the
 * pembahasan for a moment, glance at the standings, then the next question
 * starts — nobody waits for the host to press `host:next` (which still works
 * to skip ahead earlier).
 */
export const INTRO_DURATION_MS = 1_200;
/**
 * Anti-cheat floor for `puzzle` claims: the "solved" flag comes from the
 * client, and a human cannot reassemble a picture puzzle this fast — so any
 * claim arriving earlier scores as not solved.
 */
export const PUZZLE_MIN_RESPONSE_MS = 6_000;
export const REVEAL_AUTO_ADVANCE_MS = 3_500;
export const LEADERBOARD_AUTO_ADVANCE_MS = 3_000;

export type TypedServer = Server<ClientToServerEvents, ServerToClientEvents>;

/**
 * Stored quizzes may contain either the contract shape `[{ text }]` or a plain
 * `string[]` left behind by older saves. The game engine always reads `.text`,
 * so normalise everything to the contract shape before it enters a session.
 */
function toOptionObjects(options: unknown): { text: string; matchText?: string; icon?: string }[] {
  if (!Array.isArray(options)) return [];
  return options.map((option) => {
    if (typeof option === "string") return { text: option };
    if (option && typeof option === "object" && "text" in option) {
      const obj = option as { text: unknown; matchText?: unknown; icon?: unknown };
      return {
        text: String(obj.text),
        ...(obj.matchText !== undefined && obj.matchText !== null
          ? { matchText: String(obj.matchText) }
          : {}),
        ...(obj.icon !== undefined && obj.icon !== null
          ? { icon: String(obj.icon) }
          : {}),
      };
    }
    return { text: String(option) };
  });
}

function normalizeEssay(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Builds the public `question:show` payload without ever leaking answer keys.
 */
function buildPublicQuestionShow(
  session: StoredSession,
  currentQuestion: QuestionInput,
  startedAt: number,
  endsAt: number
): QuestionShow {
  const isEssay = currentQuestion.type === "essay";
  const isPuzzle = currentQuestion.type === "puzzle";
  const gridRaw = Number(currentQuestion.options[0]?.text);
  const gridSize: 3 | 4 = gridRaw === 4 ? 4 : 3;

  return {
    questionIndex: session.questionIndex,
    total: session.questions.length,
    type: currentQuestion.type,
    text: currentQuestion.text,
    imageUrl: currentQuestion.imageUrl,
    // Essay options hold accepted keywords — never send them before reveal/end!
    options: isEssay || isPuzzle ? [] : currentQuestion.options.map((o) => o.text),
    optionIcons:
      currentQuestion.type === "image_match"
        ? currentQuestion.options.map((o) => o.icon || "⭐")
        : currentQuestion.type === "memory"
          ? [currentQuestion.options[0]?.icon || "8"]
          : currentQuestion.type === "matching" &&
              currentQuestion.options.some((o) => Boolean(o.icon))
            ? currentQuestion.options.map((o) => o.icon || "")
            : undefined,
    matchOptions: session.matchingRightOptions?.[session.questionIndex],
    puzzleConfig: isPuzzle
      ? {
          gridSize,
          theme: currentQuestion.options[0]?.icon || (gridSize === 4 ? "smp-space" : "sd-park"),
        }
      : undefined,
    timeLimitSec: currentQuestion.timeLimitSec || QUESTION_TIME_DEFAULT_SEC,
    startedAt,
    endsAt,
    pointsMode: currentQuestion.pointsMode,
  };
}

/**
 * Evaluates a player's answer against a question across all 6 quiz themes.
 */
export function evaluateAnswer(
  question: QuestionInput,
  optionIndexes: number[],
  textAnswer?: string,
  responseMs?: number
): { isCorrect: boolean; matchRatio: number } {
  if (question.type === "essay") {
    const cleaned = normalizeEssay(textAnswer || "");
    if (!cleaned) return { isCorrect: false, matchRatio: 0 };
    const matched = question.options.some((opt) => {
      const kw = normalizeEssay(opt.text);
      return kw.length > 0 && (cleaned === kw || cleaned.includes(kw));
    });
    return { isCorrect: matched, matchRatio: matched ? 1 : 0 };
  }

  if (question.type === "puzzle") {
    // Instant "solved" claims are treated as unsolved (see PUZZLE_MIN_RESPONSE_MS).
    if (responseMs !== undefined && responseMs < PUZZLE_MIN_RESPONSE_MS) {
      return { isCorrect: false, matchRatio: 0 };
    }
    const solved = optionIndexes[0] === 1;
    return { isCorrect: solved, matchRatio: solved ? 1 : 0 };
  }

  if (question.type === "matching") {
    const total = question.correctIndexes.length;
    if (total === 0 || optionIndexes.length !== total) {
      return { isCorrect: false, matchRatio: 0 };
    }
    let matched = 0;
    for (let i = 0; i < total; i++) {
      if (optionIndexes[i] === question.correctIndexes[i]) matched++;
    }
    return { isCorrect: matched === total, matchRatio: matched / total };
  }

  const correctSet = new Set(question.correctIndexes);
  const playerSet = new Set(optionIndexes);
  const isCorrect =
    playerSet.size === correctSet.size &&
    [...playerSet].every((val) => correctSet.has(val));
  return { isCorrect, matchRatio: isCorrect ? 1 : 0 };
}

/**
 * Shuffles the right-column texts of a `matching` question and returns both
 * the shuffled array to display and `correctIndexes[leftIdx] = rightIdx`.
 */
function prepareMatchingShuffle(
  options: { text: string; matchText?: string }[]
): { rightOptions: string[]; correctIndexes: number[] } {
  const n = options.length;
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  // Avoid identical 1-to-1 straight-across order when n >= 2
  if (n >= 2 && order.every((origIdx, pos) => origIdx === pos)) {
    [order[0], order[1]] = [order[1], order[0]];
  }

  const rightOptions = order.map((origIdx) => options[origIdx].matchText || options[origIdx].text);
  const correctIndexes = new Array<number>(n).fill(0);
  order.forEach((origIdx, rightPos) => {
    correctIndexes[origIdx] = rightPos;
  });
  return { rightOptions, correctIndexes };
}

/**
 * Standings order: highest score first, then fastest cumulative response time,
 * then whoever joined first. Used by reveal ranks, leaderboard and podium.
 */
function sortPlayersForStandings(players: StoredPlayer[]): StoredPlayer[] {
  return [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.totalResponseMs !== b.totalResponseMs) return a.totalResponseMs - b.totalResponseMs;
    return a.joinedAt - b.joinedAt;
  });
}

function toLeaderboardEntry(player: StoredPlayer, rank: number): LeaderboardEntry {
  return {
    playerId: player.playerId,
    nickname: player.nickname,
    score: player.score,
    rank,
  };
}

/**
 * A rejoining host has no local state (its store resets to LOBBY on reload), so
 * the server replays the exact contract events that describe the current phase.
 * Ordered by how the host client applies them: `question:show` first because its
 * handler forces QUESTION_ACTIVE, then `game:phase` which restores the real phase.
 */
export type HostSnapshotEvent =
  | { event: "question:show"; payload: QuestionShow }
  | { event: "game:phase"; payload: GamePhaseEvent }
  | { event: "question:tick"; payload: QuestionTick }
  | { event: "question:reveal"; payload: QuestionReveal }
  | { event: "leaderboard:update"; payload: LeaderboardUpdate }
  | { event: "game:end"; payload: GameEnd }
  | { event: "lobby:update"; payload: LobbyUpdate }
  | { event: "host:monitor"; payload: HostMonitorUpdate };

export class GameManager {
  private activeTimers = new Map<string, NodeJS.Timeout>();
  private tickIntervals = new Map<string, NodeJS.Timeout>();
  private autoAdvanceTimers = new Map<string, NodeJS.Timeout>();

  constructor(
    private store: SessionStore,
    private io: TypedServer
  ) {}

  // ---------------------------------------------------------------------------
  // Host Operations
  // ---------------------------------------------------------------------------

  async createGame(quizId: string, settings?: Partial<GameSettings>): Promise<{ pin: string; hostToken: string }> {
    // 1. Fetch quiz from DB or construct demo quiz
    let questions: QuestionInput[] = [];

    if (process.env.DATABASE_URL) {
      try {
        const dbQuiz = await prisma.quiz.findUnique({
          where: { id: quizId },
          include: { questions: { orderBy: { order: "asc" } } },
        });

        if (dbQuiz && dbQuiz.questions.length > 0) {
          questions = dbQuiz.questions.map((q) => ({
            id: q.id,
            type: q.type as QuestionInput["type"],
            text: q.text,
            imageUrl: q.imageUrl || undefined,
            // Stored quizzes may hold either [{ text }] or plain string[] (older saves).
            options: toOptionObjects(q.options),
            correctIndexes: q.correctIndexes as number[],
            timeLimitSec: q.timeLimitSec,
            pointsMode: q.pointsMode as QuestionInput["pointsMode"],
            explanation: q.explanation || undefined,
          }));
        }
      } catch (err) {
        console.warn("[GameManager] DB query failed, using fallback questions:", err);
      }
    }

    if (questions.length === 0) {
      // Demo questions fallback if DB empty/mocking
      questions = [
        {
          id: "demo-q1",
          type: "multiple_choice",
          text: "Apa kepanjangan dari SIQAP?",
          options: [
            { text: "Sistem Informasi Akademik Pelajar" },
            { text: "Sistem Interaktif Kuis Asik Pelajar" },
            { text: "Sistem Cepat Akurasi Pintar" },
            { text: "Sarana Informasi Kuis Anak Pintar" },
          ],
          correctIndexes: [0],
          timeLimitSec: 15,
          pointsMode: "standard",
          explanation: "SIQAP adalah Sistem Informasi Akademik Pelajar.",
        },
        {
          id: "demo-q2",
          type: "true_false",
          text: "Kahoot versi gratis dibatasi hanya 10-40 pemain per sesi?",
          options: [{ text: "Benar" }, { text: "Salah" }],
          correctIndexes: [0],
          timeLimitSec: 15,
          pointsMode: "standard",
          explanation: "Benar, Kahoot gratis membatasi 10 pemain (personal) atau 40 pemain (K-12).",
        },
      ];
    }

    const defaultSettings: GameSettings = {
      maxPlayers: 300,
      streakBonus: true,
      shuffleQuestions: false,
      shuffleOptions: false,
      showLeaderboardEachQuestion: true,
      ...settings,
    };

    if (defaultSettings.shuffleQuestions) {
      questions = [...questions].sort(() => Math.random() - 0.5);
    }

    // Prepare shuffled right-column targets for any `matching` questions
    const matchingRightOptions: Record<number, string[]> = {};
    questions = questions.map((q, idx) => {
      if (q.type !== "matching") return q;
      const { rightOptions, correctIndexes } = prepareMatchingShuffle(q.options);
      matchingRightOptions[idx] = rightOptions;
      return { ...q, correctIndexes };
    });

    const pin = await this.store.generateUniquePin();
    const hostToken = `ht_${Math.random().toString(36).substring(2, 15)}_${Date.now()}`;

    const session: StoredSession = {
      pin,
      quizId,
      hostToken,
      phase: "LOBBY",
      questionIndex: 0,
      startedAt: 0,
      endsAt: 0,
      paused: false,
      remainingMsWhenPaused: 0,
      pausedTotalMs: 0,
      settings: defaultSettings,
      questions,
      matchingRightOptions,
    };

    await this.store.createSession(session);

    // Save GameSession to DB asynchronously if DB configured
    if (process.env.DATABASE_URL) {
      try {
        await prisma.gameSession.create({
          data: {
            quizId,
            pin,
            status: "LOBBY",
            settings: defaultSettings as any,
          },
        });
      } catch (err) {
        console.warn("[GameManager] Warning: could not persist initial session to DB:", err);
      }
    }

    return { pin, hostToken };
  }

  async verifyHost(pin: string, hostToken: string): Promise<boolean> {
    const session = await this.store.getSession(pin);
    return Boolean(session && session.hostToken === hostToken);
  }

  /**
   * Contract events describing the session's current phase, replayed to a host
   * that just rejoined (page reload, socket drop, second tab). The host page keeps
   * no persistent state, so without this a reload shows LOBBY while the game runs.
   *
   * Payload building is separate from emitting so it can be unit-tested directly.
   */
  async buildHostSnapshot(pin: string): Promise<HostSnapshotEvent[]> {
    const session = await this.store.getSession(pin);
    if (!session) return [];

    const players = await this.store.getPlayers(pin);
    // The closing screens also read the question (e.g. "N pertanyaan tuntas"),
    // so it is replayed for them as well — otherwise the host would fall back
    // to an invented total after a reload.
    const showsQuestion =
      session.phase === "QUESTION_INTRO" ||
      session.phase === "QUESTION_ACTIVE" ||
      session.phase === "QUESTION_REVEAL" ||
      session.phase === "PODIUM" ||
      session.phase === "ENDED";
    const currentQuestion = showsQuestion ? session.questions[session.questionIndex] : undefined;

    const events: HostSnapshotEvent[] = [];

    // 1. The question first: its client handler forces QUESTION_ACTIVE, so it has
    //    to land before game:phase restores the phase the session is really in.
    if (currentQuestion) {
      events.push({
        event: "question:show",
        payload: buildPublicQuestionShow(session, currentQuestion, session.startedAt, session.endsAt),
      });
    }

    // 2. The phase the server is actually in.
    events.push({
      event: "game:phase",
      payload: { phase: session.phase, at: Date.now(), paused: session.paused },
    });

    // 3. Whatever that phase renders.
    if (session.phase === "QUESTION_ACTIVE") {
      const answers = await this.store.getAnswers(pin, session.questionIndex);
      const remainingMs = session.paused
        ? session.remainingMsWhenPaused
        : Math.max(session.endsAt - Date.now(), 0);

      events.push({
        event: "question:tick",
        payload: {
          questionIndex: session.questionIndex,
          remainingMs,
          answeredCount: answers.length,
        },
      });
    }

    if (session.phase === "QUESTION_REVEAL" && currentQuestion) {
      const answers = await this.store.getAnswers(pin, session.questionIndex);
      const distribution = Array.from({ length: currentQuestion.options.length }, () => 0);
      for (const answer of answers) {
        for (const idx of answer.optionIndexes) {
          if (idx >= 0 && idx < distribution.length) distribution[idx]++;
        }
      }

      events.push({
        event: "question:reveal",
        payload: {
          questionIndex: session.questionIndex,
          correctIndexes: currentQuestion.correctIndexes,
          explanation: currentQuestion.explanation,
          distribution,
        },
      });
    }

    const needsStandings =
      session.phase === "LEADERBOARD" || session.phase === "PODIUM" || session.phase === "ENDED";
    if (needsStandings) {
      const sorted = sortPlayersForStandings(players);
      events.push({
        event: "leaderboard:update",
        payload: {
          top: sorted.slice(0, 5).map((p, idx) => toLeaderboardEntry(p, idx + 1)),
          totalPlayers: players.length,
        },
      });

      // The podium view also renders the standings table, so both are replayed.
      if (session.phase === "PODIUM" || session.phase === "ENDED") {
        events.push({
          event: "game:end",
          payload: { podium: sorted.slice(0, 3).map((p, idx) => toLeaderboardEntry(p, idx + 1)) },
        });
      }
    }

    // 4. Lobby & host monitor last: the host view always wants the live roster & stats.
    const monitor = await this.buildHostMonitor(pin);
    if (monitor) {
      events.push({
        event: "host:monitor",
        payload: monitor,
      });
    }

    events.push({
      event: "lobby:update",
      payload: {
        pin: session.pin,
        players: players.map((p) => ({ playerId: p.playerId, nickname: p.nickname })),
        count: players.length,
      },
    });

    return events;
  }

  /**
   * Live monitoring snapshot for the host dashboard: per-student answer status,
   * total correct answers, average response speed, and fastest responder for
   * the current question. Never emitted to players.
   */
  async buildHostMonitor(pin: string): Promise<HostMonitorUpdate | null> {
    const session = await this.store.getSession(pin);
    if (!session) return null;

    const players = await this.store.getPlayers(pin);
    const sorted = sortPlayersForStandings(players);
    const allAnswers = await this.store.getAllAnswers(pin);

    const isCurrentRevealed =
      session.phase === "QUESTION_REVEAL" ||
      session.phase === "LEADERBOARD" ||
      session.phase === "PODIUM" ||
      session.phase === "ENDED";

    const currentAnswers = allAnswers[session.questionIndex] ?? [];
    const currentAnswerByPlayer = new Map<string, StoredAnswer>(
      currentAnswers.map((a) => [a.playerId, a])
    );

    const isAnswerCorrect = (qIdx: number, ans?: StoredAnswer): boolean => {
      const q = session.questions[qIdx];
      if (!q || !ans) return false;
      return evaluateAnswer(q, ans.optionIndexes, ans.textAnswer, ans.responseMs).isCorrect;
    };

    const monitorPlayers: HostMonitorPlayer[] = sorted.map((player, idx) => {
      let correctCount = 0;
      let answeredTotal = 0;
      let responseSumMs = 0;

      for (let qIdx = 0; qIdx < session.questions.length; qIdx++) {
        const ans = allAnswers[qIdx]?.find((a) => a.playerId === player.playerId);
        if (!ans) continue;
        answeredTotal++;
        responseSumMs += ans.responseMs;

        const canRevealQ = qIdx < session.questionIndex || (qIdx === session.questionIndex && isCurrentRevealed);
        if (canRevealQ && isAnswerCorrect(qIdx, ans)) {
          correctCount++;
        }
      }

      const currentAns = currentAnswerByPlayer.get(player.playerId);
      const currentIsCorrect =
        currentAns && isCurrentRevealed
          ? isAnswerCorrect(session.questionIndex, currentAns)
          : null;

      return {
        playerId: player.playerId,
        nickname: player.nickname,
        connected: player.connected,
        score: player.score,
        rank: idx + 1,
        correctCount,
        answeredTotal,
        avgResponseMs: answeredTotal > 0 ? Math.round(responseSumMs / answeredTotal) : 0,
        currentAnswered: Boolean(currentAns),
        currentResponseMs: currentAns ? currentAns.responseMs : null,
        currentIsCorrect,
      };
    });

    // Fastest responder for the current question (prefer fastest correct once revealed)
    let fastestPlayer: HostMonitorUpdate["fastestPlayer"] = null;
    if (currentAnswers.length > 0) {
      const ordered = [...currentAnswers].sort((a, b) => a.responseMs - b.responseMs);
      const preferred = isCurrentRevealed
        ? ordered.find((a) => isAnswerCorrect(session.questionIndex, a)) ?? ordered[0]
        : ordered[0];
      const matchedPlayer = players.find((p) => p.playerId === preferred.playerId);
      if (matchedPlayer) {
        fastestPlayer = {
          playerId: matchedPlayer.playerId,
          nickname: matchedPlayer.nickname,
          responseMs: preferred.responseMs,
          isCorrect: isCurrentRevealed
            ? isAnswerCorrect(session.questionIndex, preferred)
            : null,
        };
      }
    }

    return {
      questionIndex: session.questionIndex,
      totalQuestions: session.questions.length,
      answeredCount: currentAnswers.length,
      totalPlayers: players.length,
      fastestPlayer,
      players: monitorPlayers,
    };
  }

  private async emitHostMonitor(pin: string): Promise<void> {
    const monitor = await this.buildHostMonitor(pin);
    if (monitor) {
      this.io.to(`host:${pin}`).emit("host:monitor", monitor);
    }
  }

  /**
   * A rejoining player starts from a blank store just like the host does and
   * needs the same replay: question, phase, timer, reveal and standings. The
   * host snapshot already contains exactly that, so it is reused as-is — only
   * the personal end-of-game report differs, since the host never receives it.
   * `final` travels beside the events rather than inside them so the handler
   * can emit it last, which is what sets phase ENDED on the client.
   */
  async buildPlayerSnapshot(
    pin: string,
    playerId: string
  ): Promise<{ events: HostSnapshotEvent[]; final?: PlayerFinal }> {
    const events = (await this.buildHostSnapshot(pin)).filter((e) => e.event !== "host:monitor");

    const session = await this.store.getSession(pin);
    if (session?.phase !== "ENDED") return { events };

    const players = await this.store.getPlayers(pin);
    const player = players.find((p) => p.playerId === playerId);
    if (!player) return { events };

    const allAnswers = await this.store.getAllAnswers(pin);
    return { events, final: this.buildPlayerFinal(session, players, player, allAnswers) };
  }

  /**
   * Personal report for one player: their standing in the sorted roster plus
   * every question they missed. Pure, so a player rejoining after the game can
   * be handed the same payload the live emit carried.
   */
  private buildPlayerFinal(
    session: StoredSession,
    players: StoredPlayer[],
    player: StoredPlayer,
    allAnswers: Record<number, StoredAnswer[]>
  ): PlayerFinal {
    const sorted = sortPlayersForStandings(players);

    let correctCount = 0;
    const mistakes: PlayerFinal["mistakes"] = [];
    const reviews: NonNullable<PlayerFinal["reviews"]> = [];

    for (let qIdx = 0; qIdx < session.questions.length; qIdx++) {
      const question = session.questions[qIdx];
      const ans = allAnswers[qIdx]?.find((a) => a.playerId === player.playerId);
      const playerChoices = ans?.optionIndexes ?? [];

      const { isCorrect } = evaluateAnswer(question, playerChoices, ans?.textAnswer, ans?.responseMs);

      const rightPool = session.matchingRightOptions?.[qIdx];
      let yourAnswerTexts: string[];
      let correctAnswerTexts: string[];

      if (question.type === "essay") {
        yourAnswerTexts = ans?.textAnswer ? [ans.textAnswer] : [];
        correctAnswerTexts = question.options.map((o) => o.text);
      } else if (question.type === "puzzle" || question.type === "memory") {
        yourAnswerTexts = isCorrect
          ? [question.type === "puzzle" ? "Puzzle selesai" : "Semua gambar tercocokkan"]
          : ["Belum selesai sebelum waktu habis"];
        correctAnswerTexts = [
          question.type === "puzzle" ? "Menyusun puzzle utuh" : "Mencocokkan semua gambar",
        ];
      } else if (question.type === "matching" && rightPool) {
        yourAnswerTexts = playerChoices.map(
          (rightIdx, leftIdx) =>
            `${question.options[leftIdx]?.text ?? `Item ${leftIdx + 1}`} → ${rightPool[rightIdx] ?? "?"}`
        );
        correctAnswerTexts = question.correctIndexes.map(
          (rightIdx, leftIdx) =>
            `${question.options[leftIdx]?.text ?? `Item ${leftIdx + 1}`} → ${rightPool[rightIdx] ?? "?"}`
        );
      } else {
        yourAnswerTexts = playerChoices
          .map((idx) => question.options[idx]?.text)
          .filter((t): t is string => Boolean(t));
        correctAnswerTexts = question.correctIndexes
          .map((idx) => question.options[idx]?.text)
          .filter((t): t is string => Boolean(t));
      }

      const item = {
        questionIndex: qIdx,
        questionText: question.text,
        yourAnswer: playerChoices,
        yourAnswerTexts,
        correctIndexes: question.correctIndexes,
        correctAnswerTexts,
        explanation: question.explanation,
      };

      reviews.push({ ...item, isCorrect });

      if (isCorrect) {
        correctCount++;
      } else {
        mistakes.push(item);
      }
    }

    return {
      // Standing in the roster — not the streak, which is what the old emit
      // sent here and made the review screen claim "#0" or "#5".
      finalRank: sorted.findIndex((p) => p.playerId === player.playerId) + 1,
      finalScore: player.score,
      correctCount,
      totalQuestions: session.questions.length,
      mistakes,
      reviews,
    };
  }

  async startGame(pin: string, hostToken: string): Promise<{ ok: boolean; error?: string }> {
    const session = await this.store.getSession(pin);
    if (!session || session.hostToken !== hostToken) return { ok: false, error: "NOT_HOST" };
    if (session.phase !== "LOBBY") return { ok: false, error: "INVALID_PHASE" };

    const players = await this.store.getPlayers(pin);
    if (players.length === 0) return { ok: false, error: "INVALID_PAYLOAD" };

    // Update DB status to ACTIVE
    if (process.env.DATABASE_URL) {
      try {
        await prisma.gameSession.updateMany({
          where: { pin, status: "LOBBY" },
          data: { status: "ACTIVE", startedAt: new Date() },
        });
      } catch {}
    }

    await this.transitionToIntro(pin);
    return { ok: true };
  }

  async skipQuestion(pin: string, hostToken: string): Promise<{ ok: boolean; error?: string }> {
    const session = await this.store.getSession(pin);
    if (!session || session.hostToken !== hostToken) return { ok: false, error: "NOT_HOST" };
    if (session.phase !== "QUESTION_ACTIVE") return { ok: false, error: "INVALID_PHASE" };

    this.clearTimers(pin);
    await this.finishQuestionAndAdvance(pin);
    return { ok: true };
  }

  async pauseGame(pin: string, hostToken: string): Promise<{ ok: boolean; error?: string }> {
    const session = await this.store.getSession(pin);
    if (!session || session.hostToken !== hostToken) return { ok: false, error: "NOT_HOST" };
    if (session.phase !== "QUESTION_ACTIVE" || session.paused) return { ok: false, error: "INVALID_PHASE" };

    const now = Date.now();
    const remainingMs = Math.max(session.endsAt - now, 0);

    this.clearTimers(pin);
    await this.store.updateSession(pin, {
      paused: true,
      remainingMsWhenPaused: remainingMs,
      pausedAt: now,
    });

    this.io.to(`game:${pin}`).emit("game:phase", {
      phase: "QUESTION_ACTIVE",
      at: now,
      paused: true,
    });

    return { ok: true };
  }

  async resumeGame(pin: string, hostToken: string): Promise<{ ok: boolean; error?: string }> {
    const session = await this.store.getSession(pin);
    if (!session || session.hostToken !== hostToken) return { ok: false, error: "NOT_HOST" };
    if (session.phase !== "QUESTION_ACTIVE" || !session.paused) return { ok: false, error: "INVALID_PHASE" };

    const now = Date.now();
    const remainingMs = session.remainingMsWhenPaused;
    const newEndsAt = now + remainingMs;
    const pausedTotalMs = (session.pausedTotalMs ?? 0) + (now - (session.pausedAt ?? now));

    await this.store.updateSession(pin, {
      paused: false,
      endsAt: newEndsAt,
      remainingMsWhenPaused: 0,
      pausedTotalMs,
    });

    this.io.to(`game:${pin}`).emit("game:phase", {
      phase: "QUESTION_ACTIVE",
      at: now,
      paused: false,
    });

    // Resume countdown timer
    this.scheduleQuestionTimer(pin, remainingMs);

    return { ok: true };
  }

  async nextStep(pin: string, hostToken: string): Promise<{ ok: boolean; error?: string }> {
    const session = await this.store.getSession(pin);
    if (!session || session.hostToken !== hostToken) return { ok: false, error: "NOT_HOST" };

    if (session.phase === "QUESTION_REVEAL") {
      await this.advanceAfterReveal(pin);
      return { ok: true };
    }

    if (session.phase === "LEADERBOARD") {
      await this.advanceToNextQuestionOrPodium(pin);
      return { ok: true };
    }

    if (session.phase === "PODIUM") {
      await this.transitionToEnded(pin);
      return { ok: true };
    }

    return { ok: false, error: "INVALID_PHASE" };
  }

  /**
   * Reveal → leaderboard, or straight to the next question when the per-question
   * leaderboard is off. Shared by the host's `host:next` and the auto-advance
   * timer so both paths move the game identically.
   */
  private async advanceAfterReveal(pin: string): Promise<void> {
    const session = await this.store.getSession(pin);
    if (!session) return;

    const isLastQuestion = session.questionIndex >= session.questions.length - 1;
    if (session.settings.showLeaderboardEachQuestion || isLastQuestion) {
      await this.transitionToLeaderboard(pin);
    } else {
      await this.advanceToNextQuestionOrPodium(pin);
    }
  }

  /**
   * Arms the timer that advances reveal/leaderboard without the host. Each arm
   * cancels the previous one and the callback re-checks the phase, so a manual
   * `host:next` can never be double-advanced by a stale timer.
   */
  private scheduleAutoAdvance(pin: string, delayMs: number): void {
    this.clearAutoAdvance(pin);
    const timer = setTimeout(() => {
      this.autoAdvanceTimers.delete(pin);
      void this.autoAdvance(pin);
    }, delayMs);
    this.autoAdvanceTimers.set(pin, timer);
  }

  private async autoAdvance(pin: string): Promise<void> {
    const session = await this.store.getSession(pin);
    if (!session) return;

    if (session.phase === "QUESTION_REVEAL") {
      await this.advanceAfterReveal(pin);
    } else if (session.phase === "LEADERBOARD") {
      await this.advanceToNextQuestionOrPodium(pin);
    }
  }

  private clearAutoAdvance(pin: string): void {
    const timer = this.autoAdvanceTimers.get(pin);
    if (timer) {
      clearTimeout(timer);
      this.autoAdvanceTimers.delete(pin);
    }
  }

  async endGame(pin: string, hostToken: string): Promise<{ ok: boolean; error?: string }> {
    const session = await this.store.getSession(pin);
    if (!session || session.hostToken !== hostToken) return { ok: false, error: "NOT_HOST" };

    this.clearTimers(pin);
    await this.transitionToPodium(pin);
    return { ok: true };
  }

  async kickPlayer(pin: string, hostToken: string, playerId: string): Promise<{ ok: boolean; error?: string }> {
    const session = await this.store.getSession(pin);
    if (!session || session.hostToken !== hostToken) return { ok: false, error: "NOT_HOST" };

    const player = await this.store.getPlayer(pin, playerId);
    if (!player) return { ok: false, error: "INVALID_PAYLOAD" };

    await this.store.removePlayer(pin, playerId);
    this.io.to(`player:${playerId}`).emit("player:kicked", { reason: "host" });

    // Broadcast updated lobby
    const remainingPlayers = await this.store.getPlayers(pin);
    this.io.to(`game:${pin}`).emit("lobby:update", {
      pin,
      players: remainingPlayers.map((p) => ({ playerId: p.playerId, nickname: p.nickname })),
      count: remainingPlayers.length,
    });
    await this.emitHostMonitor(pin);

    return { ok: true };
  }

  // ---------------------------------------------------------------------------
  // Player Operations
  // ---------------------------------------------------------------------------

  async joinPlayer(pin: string, rawNickname: string, socketId: string): Promise<{
    ok: boolean;
    error?: string;
    playerId?: string;
    rejoinToken?: string;
  }> {
    const session = await this.store.getSession(pin);
    if (!session) return { ok: false, error: "PIN_NOT_FOUND" };
    if (session.phase !== "LOBBY") return { ok: false, error: "GAME_ALREADY_STARTED" };

    const nickname = sanitizeNickname(rawNickname);
    if (nickname.length < 2 || nickname.length > 20 || !isNicknameAllowed(nickname)) {
      return { ok: false, error: "NICKNAME_INVALID" };
    }

    const players = await this.store.getPlayers(pin);
    if (players.length >= session.settings.maxPlayers) {
      return { ok: false, error: "GAME_FULL" };
    }

    const added = await this.store.addNickname(pin, nickname);
    if (!added) {
      return { ok: false, error: "NICKNAME_TAKEN" };
    }

    const playerId = `p_${Math.random().toString(36).substring(2, 10)}`;
    const rejoinToken = `rt_${Math.random().toString(36).substring(2, 15)}_${Date.now()}`;

    const newPlayer: StoredPlayer = {
      playerId,
      nickname,
      score: 0,
      streak: 0,
      totalResponseMs: 0,
      joinedAt: Date.now(),
      rejoinToken,
      connected: true,
      socketId,
    };

    await this.store.addPlayer(pin, newPlayer);

    const updatedPlayers = await this.store.getPlayers(pin);
    this.io.to(`game:${pin}`).emit("lobby:update", {
      pin,
      players: updatedPlayers.map((p) => ({ playerId: p.playerId, nickname: p.nickname })),
      count: updatedPlayers.length,
    });
    await this.emitHostMonitor(pin);

    return { ok: true, playerId, rejoinToken };
  }

  async rejoinPlayer(pin: string, rejoinToken: string, socketId: string): Promise<{
    ok: boolean;
    error?: string;
    playerId?: string;
    phase?: GamePhase;
  }> {
    const session = await this.store.getSession(pin);
    if (!session) return { ok: false, error: "PIN_NOT_FOUND" };

    const player = await this.store.getPlayerByRejoinToken(pin, rejoinToken);
    if (!player) return { ok: false, error: "REJOIN_FAILED" };

    await this.store.updatePlayer(pin, player.playerId, { connected: true, socketId });

    return {
      ok: true,
      playerId: player.playerId,
      phase: session.phase,
    };
  }

  async submitAnswer(
    pin: string,
    playerId: string,
    questionIndex: number,
    optionIndexes: number[],
    textAnswer?: string
  ): Promise<{ ok: boolean; error?: string }> {
    const session = await this.store.getSession(pin);
    if (!session) return { ok: false, error: "PIN_NOT_FOUND" };
    if (session.phase !== "QUESTION_ACTIVE") return { ok: false, error: "INVALID_PHASE" };
    if (session.questionIndex !== questionIndex) return { ok: false, error: "INVALID_PHASE" };

    const now = Date.now();
    // A paused clock is frozen: answers stay open until the host resumes.
    if (!session.paused && now > session.endsAt) {
      return { ok: false, error: "TIME_UP" };
    }

    // Exclude paused time so a pause never costs players points.
    const pauseMs =
      (session.pausedTotalMs ?? 0) +
      (session.paused ? now - (session.pausedAt ?? now) : 0);
    const responseMs = Math.max(now - session.startedAt - pauseMs, 0);

    const storedAnswer: StoredAnswer = {
      playerId,
      optionIndexes,
      ...(textAnswer !== undefined ? { textAnswer } : {}),
      receivedAt: now,
      responseMs,
    };

    const recorded = await this.store.recordAnswer(pin, questionIndex, storedAnswer);
    if (!recorded) {
      return { ok: false, error: "ALREADY_ANSWERED" };
    }

    // Check if all connected players have answered
    const answers = await this.store.getAnswers(pin, questionIndex);
    const players = await this.store.getPlayers(pin);
    const connectedPlayers = players.filter((p) => p.connected);

    // Notify host with updated answeredCount and live monitoring table
    const remainingMs = Math.max(session.endsAt - now, 0);
    this.io.to(`host:${pin}`).emit("question:tick", {
      questionIndex,
      remainingMs,
      answeredCount: answers.length,
    });
    await this.emitHostMonitor(pin);

    if (answers.length >= connectedPlayers.length && connectedPlayers.length > 0) {
      this.clearTimers(pin);
      await this.finishQuestionAndAdvance(pin);
    }

    return { ok: true };
  }

  // ---------------------------------------------------------------------------
  // State Machine Transitions
  // ---------------------------------------------------------------------------

  private async transitionToIntro(pin: string): Promise<void> {
    const session = await this.store.getSession(pin);
    if (!session) return;

    await this.store.updateSession(pin, { phase: "QUESTION_INTRO" });
    const now = Date.now();

    this.io.to(`game:${pin}`).emit("game:phase", {
      phase: "QUESTION_INTRO",
      at: now,
      paused: false,
    });

    // Short intro countdown before activating question
    const introTimer = setTimeout(async () => {
      await this.transitionToActiveQuestion(pin);
    }, INTRO_DURATION_MS);

    this.activeTimers.set(pin, introTimer);
  }

  private async transitionToActiveQuestion(pin: string): Promise<void> {
    const session = await this.store.getSession(pin);
    if (!session) return;

    const currentQuestion = session.questions[session.questionIndex];
    if (!currentQuestion) {
      await this.transitionToPodium(pin);
      return;
    }

    const now = Date.now();
    const timeLimitSec = currentQuestion.timeLimitSec || QUESTION_TIME_DEFAULT_SEC;
    const durationMs = timeLimitSec * 1000;
    const endsAt = now + durationMs;

    await this.store.updateSession(pin, {
      phase: "QUESTION_ACTIVE",
      startedAt: now,
      endsAt,
      paused: false,
      remainingMsWhenPaused: 0,
      pausedTotalMs: 0,
    });

    this.io.to(`game:${pin}`).emit("game:phase", {
      phase: "QUESTION_ACTIVE",
      at: now,
      paused: false,
    });

    // Emit question:show WITHOUT correctIndexes and explanation
    this.io.to(`game:${pin}`).emit(
      "question:show",
      buildPublicQuestionShow(session, currentQuestion, now, endsAt)
    );

    // Emit initial tick immediately so clients display full duration right away
    this.io.to(`game:${pin}`).emit("question:tick", {
      questionIndex: session.questionIndex,
      remainingMs: durationMs,
      answeredCount: 0,
    });
    await this.emitHostMonitor(pin);

    this.scheduleQuestionTimer(pin, durationMs);
  }

  private scheduleQuestionTimer(pin: string, durationMs: number): void {
    this.clearTimers(pin);

    // 1-second countdown tick for the whole game room — the host circle and
    // every player timer read the same server time, and the tick stops while
    // paused so every screen freezes together.
    const interval = setInterval(async () => {
      const s = await this.store.getSession(pin);
      if (!s || s.phase !== "QUESTION_ACTIVE" || s.paused) {
        clearInterval(interval);
        return;
      }

      const now = Date.now();
      const remainingMs = Math.max(s.endsAt - now, 0);
      const answers = await this.store.getAnswers(pin, s.questionIndex);

      this.io.to(`game:${pin}`).emit("question:tick", {
        questionIndex: s.questionIndex,
        remainingMs,
        answeredCount: answers.length,
      });

      if (remainingMs <= 0) {
        clearInterval(interval);
      }
    }, 1000);

    this.tickIntervals.set(pin, interval);

    // Timeout when time is up — score silently and move straight to next question
    const timeout = setTimeout(async () => {
      clearInterval(interval);
      await this.finishQuestionAndAdvance(pin);
    }, durationMs);

    this.activeTimers.set(pin, timeout);
  }

  /**
   * Computes and persists scores for the active question without broadcasting
   * right/wrong feedback to students, then moves immediately to the next
   * question (or the final podium if this was the last question).
   */
  private async finishQuestionAndAdvance(pin: string): Promise<void> {
    const session = await this.store.getSession(pin);
    if (!session) return;

    this.clearTimers(pin);

    const currentQuestion = session.questions[session.questionIndex];
    if (currentQuestion) {
      const answers = await this.store.getAnswers(pin, session.questionIndex);
      const answerMap = new Map<string, StoredAnswer>(answers.map((a) => [a.playerId, a]));
      const players = await this.store.getPlayers(pin);

      for (const player of players) {
        const ans = answerMap.get(player.playerId);
        let pointsAwarded = 0;
        let newStreak = 0;
        let responseMs = 0;

        if (ans) {
          responseMs = ans.responseMs;
          const { isCorrect, matchRatio } = evaluateAnswer(
            currentQuestion,
            ans.optionIndexes,
            ans.textAnswer,
            responseMs
          );

          if (matchRatio > 0) {
            const basePoints = calcPoints({
              isCorrect: true,
              responseMs,
              timeLimitMs: currentQuestion.timeLimitSec * 1000,
              maxPoints: MAX_POINTS_DEFAULT,
              pointsMode: currentQuestion.pointsMode,
            });
            if (isCorrect) {
              newStreak = player.streak + 1;
              const bonus = session.settings.streakBonus ? streakBonus(newStreak) : 0;
              pointsAwarded = basePoints + bonus;
            } else {
              // Partial credit for matching questions where some pairs were right
              pointsAwarded = Math.round(basePoints * matchRatio);
            }
          }
        }

        await this.store.updatePlayer(pin, player.playerId, {
          score: player.score + pointsAwarded,
          streak: newStreak,
          totalResponseMs: player.totalResponseMs + responseMs,
        });
      }
    }

    await this.advanceToNextQuestionOrPodium(pin);
    await this.emitHostMonitor(pin);
  }

  private async transitionToLeaderboard(pin: string): Promise<void> {
    const session = await this.store.getSession(pin);
    if (!session) return;

    const now = Date.now();
    await this.store.updateSession(pin, { phase: "LEADERBOARD" });

    this.io.to(`game:${pin}`).emit("game:phase", {
      phase: "LEADERBOARD",
      at: now,
      paused: false,
    });

    const players = await this.store.getPlayers(pin);
    const sorted = sortPlayersForStandings(players);

    const top: LeaderboardEntry[] = sorted.slice(0, 5).map((p, idx) => toLeaderboardEntry(p, idx + 1));

    this.io.to(`game:${pin}`).emit("leaderboard:update", {
      top,
      totalPlayers: players.length,
    });

    this.scheduleAutoAdvance(pin, LEADERBOARD_AUTO_ADVANCE_MS);
  }

  private async advanceToNextQuestionOrPodium(pin: string): Promise<void> {
    const session = await this.store.getSession(pin);
    if (!session) return;

    if (session.questionIndex < session.questions.length - 1) {
      await this.store.updateSession(pin, { questionIndex: session.questionIndex + 1 });
      await this.transitionToIntro(pin);
    } else {
      await this.transitionToPodium(pin);
    }
  }

  private async transitionToPodium(pin: string): Promise<void> {
    const session = await this.store.getSession(pin);
    if (!session) return;

    this.clearTimers(pin);
    const now = Date.now();
    await this.store.updateSession(pin, { phase: "PODIUM" });

    this.io.to(`game:${pin}`).emit("game:phase", {
      phase: "PODIUM",
      at: now,
      paused: false,
    });

    const players = await this.store.getPlayers(pin);
    const sorted = sortPlayersForStandings(players);

    const podium: LeaderboardEntry[] = sorted.slice(0, 3).map((p, idx) => toLeaderboardEntry(p, idx + 1));

    this.io.to(`game:${pin}`).emit("game:end", { podium });

    // Send final personal summary to each player so their final screen renders immediately
    const allAnswers = await this.store.getAllAnswers(pin);
    for (const player of players) {
      this.io
        .to(`player:${player.playerId}`)
        .emit("player:final", this.buildPlayerFinal(session, players, player, allAnswers));
    }

    await this.emitHostMonitor(pin);

    // Persist session to PostgreSQL in background
    this.persistToDatabase(pin, sorted, session);
  }

  private async transitionToEnded(pin: string): Promise<void> {
    const session = await this.store.getSession(pin);
    if (!session) return;

    const now = Date.now();
    await this.store.updateSession(pin, { phase: "ENDED" });

    this.io.to(`game:${pin}`).emit("game:phase", {
      phase: "ENDED",
      at: now,
      paused: false,
    });

    const players = await this.store.getPlayers(pin);
    const allAnswers = await this.store.getAllAnswers(pin);

    // Send the personal report to each player; the rank comes from the sorted
    // standings inside buildPlayerFinal, not from the player's streak.
    for (const player of players) {
      this.io
        .to(`player:${player.playerId}`)
        .emit("player:final", this.buildPlayerFinal(session, players, player, allAnswers));
    }
  }

  private async persistToDatabase(
    pin: string,
    sortedPlayers: StoredPlayer[],
    session: StoredSession
  ): Promise<void> {
    if (!process.env.DATABASE_URL) {
      console.log(`[GameManager] DATABASE_URL not set, skipping DB persistence for ${pin}`);
      return;
    }

    try {
      const now = new Date();
      await prisma.gameSession.updateMany({
        where: { pin },
        data: {
          status: "ENDED",
          endedAt: now,
        },
      });

      const dbSession = await prisma.gameSession.findFirst({
        where: { pin },
      });

      if (!dbSession) return;

      const allAnswers = await this.store.getAllAnswers(pin);

      for (let i = 0; i < sortedPlayers.length; i++) {
        const p = sortedPlayers[i];
        const dbPlayer = await prisma.player.create({
          data: {
            sessionId: dbSession.id,
            nickname: p.nickname,
            finalScore: p.score,
            finalRank: i + 1,
          },
        });

        // Insert answers
        for (let qIdx = 0; qIdx < session.questions.length; qIdx++) {
          const ans = allAnswers[qIdx]?.find((a) => a.playerId === p.playerId);
          if (ans) {
            const question = session.questions[qIdx];
            const { isCorrect, matchRatio } = evaluateAnswer(
              question,
              ans.optionIndexes,
              ans.textAnswer,
              ans.responseMs
            );

            await prisma.answer.create({
              data: {
                sessionId: dbSession.id,
                playerId: dbPlayer.id,
                questionIndex: qIdx,
                optionIndexes: ans.optionIndexes,
                isCorrect,
                responseTimeMs: ans.responseMs,
                pointsAwarded: matchRatio > 0 ? Math.round(calcPoints({
                  isCorrect: true,
                  responseMs: ans.responseMs,
                  timeLimitMs: question.timeLimitSec * 1000,
                  pointsMode: question.pointsMode,
                }) * matchRatio) : 0,
              },
            });
          }
        }
      }
      console.log(`[GameManager] Session ${pin} persisted successfully to PostgreSQL.`);
    } catch (err) {
      console.warn(`[GameManager] Error persisting session ${pin} to PostgreSQL:`, err);
    }
  }

  private clearTimers(pin: string): void {
    const active = this.activeTimers.get(pin);
    if (active) {
      clearTimeout(active);
      this.activeTimers.delete(pin);
    }

    const interval = this.tickIntervals.get(pin);
    if (interval) {
      clearInterval(interval);
      this.tickIntervals.delete(pin);
    }

    this.clearAutoAdvance(pin);
  }
}
