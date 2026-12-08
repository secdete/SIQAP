// Uji ganti jawaban (overwrite) dengan 2 pemain + reviews di player:final.
// Alur: A jawab SALAH -> 900ms -> A GANTI ke BENAR (soal masih aktif, B belum jawab)
//       -> B jawab benar -> soal selesai -> ulangi soal 2 -> podium -> player:final A.
// Pakai: node e2e-change.mjs
import { io } from "socket.io-client";

const URL = "https://siqap-realtime.onrender.com";
const QUIZ_ID = "cmwvw2mdt000108kxwl6mcrmc"; // kuis uji (isi bisa berubah; lihat hasil akhir)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 21), ...a);

const mk = (name) => {
  const s = io(URL, { transports: ["websocket"], reconnection: false, timeout: 60_000 });
  s.on("connect", () => log(`${name} connected`));
  s.on("connect_error", (e) => log(`${name} connect_error:`, e.message));
  s.on("game:phase", (p) => log(`${name} phase ${p.phase}`));
  s.on("question:show", (p) => log(`${name} q${p.questionIndex} "${p.text.slice(0, 42)}" sisa ${p.endsAt - Date.now()}ms`));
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
let changedDone = false;
let a1 = null;
let a2 = null;
let finalA = null;
let done = false;

function finish(code) {
  if (done) return;
  done = true;
  console.log("\n=== RINGKASAN ===");
  console.log("PIN:", pin);
  console.log("jawab salah (A):", JSON.stringify(a1));
  console.log("ganti benar (A):", JSON.stringify(a2));
  const verdict =
    a1?.ok && a2?.ok
      ? "OVERWRITE DITERIMA (ganti jawaban didukung server)"
      : !a2?.ok
      ? `GANTI DITOLAK: ${a2?.error ?? "?"}`
      : "AKS TIDAK LENGKAP";
  console.log("VERDICT:", verdict);
  console.log("finalA:", JSON.stringify(finalA));
  process.exit(code);
}

// A: uji overwrite di soal 1, jawab normal di soal berikutnya
A.on("question:show", async (p) => {
  if (p.questionIndex === 0) {
    a1 = await emitAck(A, "player:answer", { pin, questionIndex: 0, optionIndexes: [1] }, "A-salah");
    await sleep(900);
    a2 = await emitAck(A, "player:answer", { pin, questionIndex: 0, optionIndexes: [0] }, "A-ganti-benar");
    changedDone = true;
    if (!a1?.ok || !a2?.ok) {
      // tetap lanjut agar game selesai rapi
    }
  } else {
    await emitAck(A, "player:answer", { pin, questionIndex: p.questionIndex, optionIndexes: [0] }, "A-kunci");
  }
});
A.on("player:final", (p) => {
  finalA = p;
  log(
    "A player:final:",
    JSON.stringify({
      rank: p.finalRank,
      skor: p.finalScore,
      benar: `${p.correctCount}/${p.totalQuestions}`,
      mistakes: p.mistakes.length,
      reviews: p.reviews?.length ?? null,
      detail: p.reviews?.map((r) => ({ q: r.questionIndex + 1, ok: r.isCorrect, jw: r.yourAnswer })),
    })
  );
  finish(0);
});

// B: tunggu A selesai ganti, baru jawab (agar soal tetap aktif saat A ganti)
B.on("question:show", async (p) => {
  if (p.questionIndex === 0) {
    while (!changedDone && !done) await sleep(120);
    await emitAck(B, "player:answer", { pin, questionIndex: 0, optionIndexes: [0] }, "B-q1");
  } else {
    await emitAck(B, "player:answer", { pin, questionIndex: p.questionIndex, optionIndexes: [0] }, `B-q${p.questionIndex + 1}`);
  }
});

async function waitForConnected(sock, ms) {
  const t0 = Date.now();
  while (!sock.connected && Date.now() - t0 < ms) await sleep(150);
  return sock.connected;
}

(async () => {
  if (!(await waitForConnected(host, 60_000)) || !(await waitForConnected(A, 60_000)) || !(await waitForConnected(B, 60_000))) {
    log("koneksi socket gagal (server mungkin masih bangun)");
    finish(2);
    return;
  }

  const hc = await new Promise((r) => host.emit("host:create", { quizId: QUIZ_ID }, r));
  log("host:create ->", JSON.stringify(hc));
  if (!hc?.ok) return finish(3);
  pin = hc.pin ?? hc.data?.pin;

  const pj = await emitAck(A, "player:join", { pin, nickname: "Bot-A" }, "A-join");
  const pj2 = await emitAck(B, "player:join", { pin, nickname: "Bot-B" }, "B-join");
  if (!pj?.ok || !pj2?.ok) return finish(4);

  const st = await emitAck(host, "host:start", { pin }, "start");
  if (!st?.ok) return finish(5);

  log("game berjalan...");
  setTimeout(() => {
    log("TIMEOUT 90s");
    finish(finalA ? 0 : 6);
  }, 90_000);
})();
