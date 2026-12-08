"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import confetti from "canvas-confetti";
import { RotateCcw, Trophy, Play, KeyRound, Loader2 } from "lucide-react";
import { MatchingBoard } from "@/components/MatchingBoard";
import { MATCHING_DATA } from "./games-data";
import { QUESTION_COUNT_OPTIONS } from "./subject-question-bank";
import { sounds } from "@/lib/sound";
import { launchArenaAsHost } from "@/lib/host-arena";

interface ShuffledRound {
  prompt: string;
  leftItems: string[];
  rightItems: string[];
  correctMapping: number[];
}

function shufflePairs(pairs: { left: string; right: string }[]): {
  rightItems: string[];
  correctMapping: number[];
} {
  const n = pairs.length;
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  if (n >= 2 && order.every((orig, pos) => orig === pos)) {
    [order[0], order[1]] = [order[1], order[0]];
  }
  const rightItems = order.map((orig) => pairs[orig].right);
  const correctMapping = new Array<number>(n).fill(0);
  order.forEach((orig, pos) => {
    correctMapping[orig] = pos;
  });
  return { rightItems, correctMapping };
}

/**
 * Standalone Tarik Garis arena game for SD & SMA reusing MatchingBoard.
 */
export function MatchingArenaGame({
  level,
  onBack,
}: {
  level: "SD" | "SMA";
  onBack: () => void;
}) {
  const router = useRouter();
  const [started, setStarted] = useState(false);
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [isHosting, setIsHosting] = useState(false);
  const [hostError, setHostError] = useState<string | null>(null);
  const [seed, setSeed] = useState(0);

  const rounds: ShuffledRound[] = useMemo(() => {
    void seed;
    const base = MATCHING_DATA[level];
    return Array.from({ length: questionCount }, (_, idx) => {
      const round = base[idx % base.length];
      const { rightItems, correctMapping } = shufflePairs(round.pairs);
      const roundTag = idx >= base.length ? ` (Latihan #${Math.floor(idx / base.length) + 1})` : "";
      return {
        prompt: `${round.prompt}${roundTag}`,
        leftItems: round.pairs.map((p) => p.left),
        rightItems,
        correctMapping,
      };
    });
  }, [level, seed, questionCount]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [results, setResults] = useState<{ roundIndex: number; mapping: number[]; matched: number }[]>([]);
  const [finished, setFinished] = useState(false);

  const current = rounds[roundIdx];

  const handleSubmit = (mapping: number[]) => {
    sounds.tap();
    let matched = 0;
    for (let i = 0; i < current.correctMapping.length; i++) {
      if (mapping[i] === current.correctMapping[i]) matched++;
    }
    const earned = Math.round((matched / current.correctMapping.length) * 1000);
    setScore((s) => s + earned);
    setResults((prev) => [...prev, { roundIndex: roundIdx, mapping, matched }]);

    if (roundIdx + 1 >= rounds.length) {
      setFinished(true);
      sounds.podium();
      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
    } else {
      setRoundIdx((i) => i + 1);
    }
  };

  const handleRestart = () => {
    setSeed((s) => s + 1);
    setRoundIdx(0);
    setScore(0);
    setResults([]);
    setFinished(false);
  };

  const handleStartAsHost = async () => {
    setHostError(null);
    setIsHosting(true);
    try {
      const base = MATCHING_DATA[level];
      const hostQuestions = Array.from({ length: questionCount }, (_, idx) => {
        const r = base[idx % base.length];
        const roundTag = idx >= base.length ? ` (Latihan #${Math.floor(idx / base.length) + 1})` : "";
        return {
          type: "matching" as const,
          text: `${r.prompt}${roundTag}`,
          options: r.pairs.map((p) => ({ text: p.left, matchText: p.right })),
          correctIndexes: r.pairs.map((_, pIdx) => pIdx),
          timeLimitSec: 25,
        };
      });
      const pin = await launchArenaAsHost({
        title: `Tarik Garis ${level} (${questionCount} Soal)`,
        description: `Sesi Live Tarik Garis jenjang ${level} berisi ${questionCount} soal interaktif.`,
        questions: hostQuestions,
      });
      router.push(`/host/${pin}`);
    } catch (err: unknown) {
      setHostError(err instanceof Error ? err.message : "Gagal membuat sesi Host.");
      setIsHosting(false);
    }
  };

  if (!started) {
    return (
      <div className="max-w-xl mx-auto bg-white border-2 border-siqap-orange-dark rounded-3xl p-6 shadow-md space-y-5">
        <div>
          <span className="text-[11px] font-black uppercase tracking-wider text-siqap-orange-dark">
            GAMES {level} · TARIK GARIS
          </span>
          <h2 className="text-2xl font-black text-siqap-navy">
            Tarik Garis {level}
          </h2>
          <p className="text-xs font-semibold text-siqap-muted mt-1">
            Hubungkan setiap item di kolom kiri ke pasangan yang tepat di kolom kanan. Pilih jumlah soal lalu mulai sendiri atau jadi Host!
          </p>
        </div>

        <div className="space-y-2.5">
          <label className="block text-xs font-black uppercase tracking-wider text-siqap-navy">
            Pilih Jumlah Soal (5 – 100 Soal)
          </label>
          <div className="flex flex-wrap gap-2">
            {QUESTION_COUNT_OPTIONS.map((cnt) => {
              const active = questionCount === cnt;
              return (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setQuestionCount(cnt)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black border-2 transition cursor-pointer ${
                    active
                      ? "bg-siqap-orange text-siqap-navy border-siqap-navy shadow-sm"
                      : "bg-white text-siqap-navy border-siqap-border hover:border-siqap-orange"
                  }`}
                >
                  {cnt} Soal
                </button>
              );
            })}
          </div>
        </div>

        {hostError && (
          <div className="p-3 rounded-xl bg-quiz-red/10 border border-quiz-red text-xs font-bold text-quiz-red-dark">
            {hostError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-siqap-border">
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2.5 rounded-xl bg-siqap-cream border border-siqap-border text-siqap-navy font-bold text-xs cursor-pointer"
          >
            ← Pilih Game Lain
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                handleRestart();
                setStarted(true);
              }}
              className="px-4 py-3 rounded-2xl bg-siqap-cream hover:bg-siqap-sand border-2 border-siqap-navy text-siqap-navy font-black text-xs sm:text-sm inline-flex items-center space-x-1.5 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Main Sendiri ({rounds.length} Soal)</span>
            </button>
            <button
              type="button"
              disabled={isHosting}
              onClick={() => void handleStartAsHost()}
              className="px-5 py-3 rounded-2xl bg-siqap-orange hover:bg-siqap-orange-hover disabled:opacity-60 text-siqap-navy font-black text-xs sm:text-sm inline-flex items-center space-x-1.5 shadow-lg cursor-pointer"
            >
              {isHosting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <KeyRound className="w-4 h-4" />
              )}
              <span>{isHosting ? "Membuat PIN..." : "Mulai sebagai Host (PIN)"}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (finished) {
    return (
      <div className="max-w-lg mx-auto bg-white border-2 border-siqap-orange-dark rounded-3xl p-6 shadow-md space-y-5">
        <div className="text-center space-y-2">
          <Trophy className="w-10 h-10 text-siqap-orange-dark mx-auto" />
          <h2 className="text-2xl font-black text-siqap-navy">Tarik Garis {level} Selesai!</h2>
          <p className="text-3xl font-black text-siqap-orange-dark">{score} poin</p>
        </div>

        <div className="space-y-3">
          {results.map((res, idx) => {
            const r = rounds[res.roundIndex];
            return (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-siqap-cream border border-siqap-border text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between font-bold">
                  <span className="text-siqap-muted">RONDE {idx + 1}</span>
                  <span className="text-siqap-orange-dark">
                    {res.matched}/{r.leftItems.length} pasangan benar
                  </span>
                </div>
                <p className="font-bold text-siqap-navy">{r.prompt}</p>
                <ul className="space-y-1 pt-1">
                  {r.leftItems.map((leftText, li) => {
                    const picked = r.rightItems[res.mapping[li]];
                    const correct = r.rightItems[r.correctMapping[li]];
                    const ok = res.mapping[li] === r.correctMapping[li];
                    return (
                      <li key={li} className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-siqap-navy">
                          {leftText} → {picked}
                        </span>
                        <span className={ok ? "text-quiz-green-dark font-bold" : "text-quiz-red font-bold"}>
                          {ok ? "Benar ✓" : `Kunci: ${correct}`}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2.5 rounded-xl bg-siqap-cream border border-siqap-border text-siqap-navy font-bold text-xs cursor-pointer"
          >
            ← Pilih Game Lain
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="px-4 py-2.5 rounded-xl bg-siqap-orange hover:bg-siqap-orange-hover text-siqap-navy font-black text-xs inline-flex items-center space-x-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Main Lagi</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto bg-white border-2 border-siqap-orange-dark rounded-3xl p-5 sm:p-6 shadow-md space-y-5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-black uppercase tracking-wider text-siqap-orange-dark">
          {level} · TARIK GARIS · RONDE {roundIdx + 1}/{rounds.length}
        </span>
        <span className="px-3 py-1 rounded-xl bg-siqap-navy text-white text-xs font-black">
          Skor: {score}
        </span>
      </div>

      <div className="p-4 rounded-2xl bg-siqap-cream border border-siqap-border">
        <h2 className="text-lg sm:text-xl font-black text-siqap-navy leading-snug">
          {current.prompt}
        </h2>
      </div>

      <MatchingBoard
        questionKey={`${level}-${seed}-${roundIdx}`}
        leftItems={current.leftItems}
        rightItems={current.rightItems}
        onSubmit={handleSubmit}
      />

      <button
        type="button"
        onClick={onBack}
        className="text-xs font-bold text-siqap-muted hover:text-siqap-navy cursor-pointer"
      >
        ← Kembali ke pilihan game
      </button>
    </div>
  );
}
