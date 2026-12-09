// Uji tipe soal baru di production: matching 5 pasangan (uji max 6),
// esai kata kunci, MC kontrol, + anti-cheat floor puzzle.
// 2 pemain: A benar semua kecuali puzzle klaim instan (harus difloor jadi
// salah); B matching parsial + puzzle klaim setelah lewat floor (harus benar).
// Pakai: node e2e-newtypes.mjs <quizId>
import { io } from "socket.io-client";

const URL = "https://siqap-realtime.onrender.com";
const QUIZ_ID = process.argv[2];
if (!QUIZ_ID) {
  console.error("pakai: node e2e-newtypes.mjs <quizId>");
  process.exit(1);
}

const PAIRS = {
  Jakarta: "Indonesia",
  Tokyo: "Jepang",
  Paris: "Prancis",
  Berlin: "Jerman",
  Roma: "Italia",
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 21), ...a);

const mk = (name) => {
  const s = io(URL, { transports: ["websocket"], reconnection: false, timeout: 60000 });
  s.on("connect", () => log(`${name} connected`));
  s.on("connect_error", (e) => log(`${name} connect_error:`, e.message));
  s.on("game:phase", (p) => log(`${name} phase ${p.phase}`));
  s.on("question:show", (p) =>
    log(
      `${name} q${p.questionIndex} type=${p.type} opts=${JSON.stringify(p.options).slice(0, 140)} match=${JSON.stringify(p.matchOptions ?? null)}`
    )
  );
  return s;
};

const host = mk("host");
const A = mk("A");
const B = mk("B");

const emitAck = (sock, ev, payload, tag) =>
  new Promise((resolve) => {
    const t = Date.now();
    sock.emit(ev, payload, (ack) => {
      log(`ack[${tag}] ${ev} ${Date.now() - t}ms:`, JSON.stringify(ack));
      resolve(ack);
    });
  });

let pin = null;
let finalA = null;
let finalB = null;
let done = false;

const brief = (p) => ({
  benar: `${p.correctCount}/${p.totalQuestions}`,
  skor: p.finalScore,
  mistakes: p.mistakes?.length ?? null,
  reviews:
    p.reviews?.map((r) => ({
      q: r.questionIndex + 1,
      ok: r.isCorrect,
      jw: r.yourAnswerTexts,
      kunci: r.correctAnswerTexts,
    })) ?? null,
});

A.on("player:final", (p) => {
  finalA = p;
  log("A final:", JSON.stringify(brief(p)));
  tryFinish();
});
B.on("player:final", (p) => {
  finalB = p;
  log("B final:", JSON.stringify(brief(p)));
  tryFinish();
});

function tryFinish() {
  if (!finalA || !finalB || done) return;
  done = true;
  summarize();
}

function summarize() {
  const a = finalA;
  const b = finalB;
  const matchA = a.reviews?.find((r) => r.questionIndex === 0);
  const essayA = a.reviews?.find((r) => r.questionIndex === 1);
  const mcA = a.reviews?.find((r) => r.questionIndex === 2);
  const puzzleA = a.reviews?.find((r) => r.questionIndex === 3);
  const puzzleB = b.reviews?.find((r) => r.questionIndex === 3);

  const okA3 = a.correctCount === 3 && a.totalQuestions === 4;
  const okReviews = a.reviews?.length === 4;
  const okMatch =
    matchA?.isCorrect === true &&
    matchA.correctAnswerTexts?.some((t) => t.includes("Jakarta → Indonesia")) &&
    matchA.yourAnswerTexts?.some((t) => t.includes("Roma → Italia"));
  const okEssay =
    essayA?.isCorrect === true &&
    (essayA.yourAnswerTexts?.[0] ?? "").toLowerCase().includes("sistem informasi akademik pelajar") &&
    (essayA.correctAnswerTexts?.[0] ?? "").toLowerCase().includes("sistem informasi");
  const okMc = mcA?.isCorrect === true;
  const okPartial = b.finalScore > 0 && b.finalScore < a.finalScore;
  const okPartialFlag = b.reviews?.find((r) => r.questionIndex === 0)?.isCorrect === false;
  const okFloorA = puzzleA?.isCorrect === false;
  const okLegitB = puzzleB?.isCorrect === true;

  console.log("\n=== RINGKASAN UJI TIPE BARU ===");
  console.log("A 3/3 benar            :", okA3, `(${a.correctCount}/${a.totalQuestions}, skor ${a.finalScore})`);
  console.log("A reviews lengkap 3    :", okReviews);
  console.log("teks matching benar    :", okMatch, JSON.stringify(matchA?.correctAnswerTexts));
  console.log("esai: ketik + kunci    :", okEssay, JSON.stringify(essayA));
  console.log("MC kontrol benar       :", okMc);
  console.log(
    "B skor parsial (0<B<A)  :",
    okPartial,
    `(B=${b.finalScore}, A=${a.finalScore})`,
    "| B matching salah tapi >0:",
    okPartialFlag
  );
  console.log("puzzle A instan difloor:", okFloorA, `(benar=${puzzleA?.isCorrect})`);
  console.log("puzzle B lewat floor   :", okLegitB, `(benar=${puzzleB?.isCorrect})`);
  const pass =
    okA3 && okReviews && okMatch && okEssay && okMc && okPartial && okPartialFlag && okFloorA && okLegitB;
  console.log(pass ? "\n=== SEMUA LULUS ===" : "\n=== ADA YANG GAGAL ===");
  process.exit(pass ? 0 : 7);
}

A.on("question:show", async (p) => {
  if (p.questionIndex === 0) {
    const right = p.matchOptions ?? [];
    const mapping = p.options.map((l) => right.indexOf(PAIRS[l]));
    log("A mapping:", JSON.stringify(mapping), "left:", JSON.stringify(p.options), "right:", JSON.stringify(right));
    const ack = await emitAck(A, "player:answer", { pin, questionIndex: 0, optionIndexes: mapping }, "A-matching");
    if (!ack?.ok) log("!! A matching DITOLAK");
  } else if (p.questionIndex === 1) {
    await emitAck(
      A,
      "player:answer",
      { pin, questionIndex: 1, optionIndexes: [0], textAnswer: "Sistem Informasi Akademik Pelajar" },
      "A-esai"
    );
  } else if (p.questionIndex === 3) {
    // Puzzle: A mengklaim "selesai" seketika — server harus menganggapnya salah.
    await emitAck(A, "player:answer", { pin, questionIndex: 3, optionIndexes: [1] }, "A-puzzle-instan");
  } else {
    await emitAck(A, "player:answer", { pin, questionIndex: p.questionIndex, optionIndexes: [0] }, `A-q${p.questionIndex + 1}`);
  }
});

B.on("question:show", async (p) => {
  if (p.questionIndex === 0) {
    const right = p.matchOptions ?? [];
    const mapping = p.options.map((l) => {
      if (l === "Berlin") return right.indexOf("Italia"); // sengaja salah
      if (l === "Roma") return right.indexOf("Jerman"); // sengaja salah
      return right.indexOf(PAIRS[l]);
    });
    log("B mapping parsial:", JSON.stringify(mapping));
    await emitAck(B, "player:answer", { pin, questionIndex: 0, optionIndexes: mapping }, "B-matching");
  } else if (p.questionIndex === 1) {
    await emitAck(
      B,
      "player:answer",
      { pin, questionIndex: 1, optionIndexes: [0], textAnswer: "jawaban asal-asalan" },
      "B-esai-salah"
    );
  } else if (p.questionIndex === 3) {
    // Puzzle: B menunggu lewat floor (6 dtk) lalu mengklaim selesai → benar.
    await sleep(7_000);
    await emitAck(B, "player:answer", { pin, questionIndex: 3, optionIndexes: [1] }, "B-puzzle-7dtk");
  } else {
    await emitAck(B, "player:answer", { pin, questionIndex: p.questionIndex, optionIndexes: [1] }, `B-q${p.questionIndex + 1}`);
  }
});

async function waitConn(sock, ms) {
  const t0 = Date.now();
  while (!sock.connected && Date.now() - t0 < ms) await sleep(150);
  return sock.connected;
}

(async () => {
  if (!(await waitConn(host, 60000)) || !(await waitConn(A, 60000)) || !(await waitConn(B, 60000))) {
    log("koneksi socket gagal (server mungkin bangun dingin)");
    process.exit(2);
  }

  const hc = await new Promise((r) => host.emit("host:create", { quizId: QUIZ_ID }, r));
  log("host:create ->", JSON.stringify(hc));
  if (!hc?.ok) return process.exit(3);
  pin = hc.pin ?? hc.data?.pin;

  const pj = await emitAck(A, "player:join", { pin, nickname: "Uji-A" }, "A-join");
  const pj2 = await emitAck(B, "player:join", { pin, nickname: "Uji-B" }, "B-join");
  if (!pj?.ok || !pj2?.ok) return process.exit(4);

  const st = await emitAck(host, "host:start", { pin }, "start");
  if (!st?.ok) return process.exit(5);

  log("game berjalan...");
  setTimeout(() => {
    log("TIMEOUT 150s — final belum lengkap");
    process.exit(finalA ? 7 : 6);
  }, 150_000);
})();
