// Uji beban produksi: N pemain join bergelombang (10/menit/IP — batas kontrak
// §12, jadi dari satu IP penuh 250 pemain butuh ~25 menit), lalu main satu
// kuis penuh. Ukur: latensi connect/join/answer (p50/p95), fan-out
// question:show, join yang kena RATE_LIMITED, disconnect, dan health akhir.
// Pakai: node loadtest-load.mjs <quizId> [total=250]
import { io } from "socket.io-client";

const URL = "https://siqap-realtime.onrender.com";
const QUIZ_ID = process.argv[2];
const TOTAL = Number(process.argv[3] || 250);
if (!QUIZ_ID) {
  console.error("pakai: node loadtest-load.mjs <quizId> [total]");
  process.exit(1);
}

const PER_WINDOW = 10; // MAX_JOINS_PER_MINUTE (rate-limit.ts)
const WINDOW_MS = 63_000; // jendela tetap 60 dtk dari join pertama + margin 3 dtk
const ANSWER_SPREAD_MS = 3_000; // jawaban menyebar seperti pemain nyata

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 21), ...a);
const pct = (arr, p) => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
};

const stat = {
  connectMs: [],
  joinMs: [],
  joinOk: 0,
  joinRateLimited: 0,
  joinOtherFail: 0,
  connectErrors: 0,
  disconnects: 0,
  answerMs: [],
  answerOk: 0,
  answerFail: 0,
  // fan-out: kapan tiap pemain menerima question:show per soal
  showFirst: new Map(),
  showLast: new Map(),
  finals: 0,
};

// Player sockets kept for survivor counts: run #3 showed sockets can be
// kicked mid-ramp, so "joined" and "still connected at start" differ.
const playerSockets = [];
let aliveAtStart = 0;

// A socket can die silently during a long lobby wait; log it the moment it
// happens (with uptime) instead of only counting it in the final report.
const watched = (sock, name, t0) => {
  sock.on("disconnect", (reason) =>
    log(`PUTUS ${name} setelah ${Math.round((Date.now() - t0) / 1000)}dtk: ${reason}`)
  );
  sock.on("connect_error", (e) => log(`ERR ${name}: ${e.message}`));
};

const emitAck = (sock, ev, payload) =>
  new Promise((resolve) => {
    const t = Date.now();
    const timer = setTimeout(() => resolve({ ok: false, error: "ACK_TIMEOUT" }), 15_000);
    sock.emit(ev, payload, (ack) => {
      clearTimeout(timer);
      resolve({ ack, ms: Date.now() - t });
    });
  });

// ---- Host: buat sesi ----
const host = io(URL, { transports: ["websocket"], reconnection: false, timeout: 60_000 });
watched(host, "host", Date.now());
host.on("connect_error", (e) => {
  stat.connectErrors++;
  log("host connect_error:", e.message);
});
host.on("game:phase", (p) => log("host phase:", p?.phase ?? JSON.stringify(p)));

let pin = null;

async function connectPlayer(name) {
  const t0 = Date.now();
  const s = io(URL, { transports: ["websocket"], reconnection: false, timeout: 30_000 });
  s.on("connect_error", () => stat.connectErrors++);
  s.on("disconnect", () => stat.disconnects++);
  watched(s, name, t0);
  s.on("question:show", (p) => {
    const at = Date.now();
    const prev = stat.showFirst.get(p.questionIndex);
    if (prev === undefined || at < prev) stat.showFirst.set(p.questionIndex, at);
    const prevL = stat.showLast.get(p.questionIndex);
    if (prevL === undefined || at > prevL) stat.showLast.set(p.questionIndex, at);
    // jawaban menyebar acak supaya beban skoring realistis, bukan herd seragam
    const delay = Math.floor(Math.random() * ANSWER_SPREAD_MS);
    setTimeout(async () => {
      // bentuk jawaban sesuai tipe: matching butuh satu index per pasangan,
      // esai butuh teks, sisanya satu opsi (engine menolak panjang yang salah)
      const optionIndexes =
        p.type === "matching" ? (p.options ?? []).map((_, i) => i) : [0];
      const r = await emitAck(s, "player:answer", {
        pin,
        questionIndex: p.questionIndex,
        optionIndexes,
        textAnswer: "jawaban uji beban",
      });
      if (r.ack?.ok) {
        stat.answerOk++;
        stat.answerMs.push(r.ms);
      } else {
        stat.answerFail++;
      }
    }, delay);
  });
  s.on("player:final", () => {
    stat.finals++;
  });

  const connected = await new Promise((resolve) => {
    const iv = setInterval(() => {
      if (s.connected) {
        clearInterval(iv);
        resolve(true);
      }
    }, 50);
    setTimeout(() => {
      clearInterval(iv);
      resolve(false);
    }, 30_000);
  });
  if (!connected) {
    s.close();
    return { ok: false, ms: Date.now() - t0 };
  }
  const connectMs = Date.now() - t0;
  stat.connectMs.push(connectMs);

  const j = await emitAck(s, "player:join", { pin, nickname: name });
  if (j.ack?.ok) {
    stat.joinOk++;
    stat.joinMs.push(j.ms);
    return { ok: true, socket: s, connectMs };
  }
  if (j.ack?.error === "RATE_LIMITED") stat.joinRateLimited++;
  else stat.joinOtherFail++;
  s.close();
  return { ok: false, ms: j.ms, error: j.ack?.error };
}

(async () => {
  // tunggu host connect (bangunkan instance kalau tidur)
  const t0 = Date.now();
  while (!host.connected && Date.now() - t0 < 90_000) await sleep(200);
  if (!host.connected) {
    log("host gagal connect — server tidur/ down");
    process.exit(2);
  }
  log(`host connected dalam ${Date.now() - t0}ms`);

  const hc = await emitAck(host, "host:create", { quizId: QUIZ_ID });
  if (!hc.ack?.ok) {
    log("host:create gagal:", JSON.stringify(hc.ack));
    process.exit(3);
  }
  pin = hc.ack.pin ?? hc.ack.data?.pin;
  log(`sesi PIN ${pin} — target ${TOTAL} pemain, ${Math.ceil(TOTAL / PER_WINDOW)} gelombang`);

  const started = Date.now();
  let joined = 0;
  for (let wave = 0; joined < TOTAL; wave++) {
    const waveStart = Date.now();
    const batch = Math.min(PER_WINDOW, TOTAL - joined);
    const results = await Promise.all(
      Array.from({ length: batch }, (_, i) =>
        // Stagger: 10 simultaneous TLS handshakes plus the roster-broadcast
        // burst stall this single-process harness for >5s, which trips the
        // server's 5s pong deadline and gets sockets kicked (run #3 finding).
        sleep(i * 300).then(() => connectPlayer(`Beban-${joined + i + 1}`))
      )
    );
    results.filter((r) => r.ok && r.socket).forEach((r) => playerSockets.push(r.socket));
    joined += results.filter((r) => r.ok).length;
    log(
      `gelombang ${wave + 1}: ok=${results.filter((r) => r.ok).length}/${batch} ` +
        `total=${joined}/${TOTAL} RL=${stat.joinRateLimited} err=${stat.joinOtherFail}`
    );
    if (joined < TOTAL) {
      const wait = WINDOW_MS - (Date.now() - waveStart);
      if (wait > 0) await sleep(wait);
    }
  }
  log(`join selesai dalam ${((Date.now() - started) / 60_000).toFixed(1)} menit — joinOk=${stat.joinOk}`);
  aliveAtStart = playerSockets.filter((s) => s.connected).length;
  log(`masih terhubung saat start: ${aliveAtStart}/${stat.joinOk}`);

  const st = await emitAck(host, "host:start", { pin });
  if (!st.ack?.ok) {
    log("host:start gagal:", JSON.stringify(st.ack));
    process.exit(4);
  }
  log("game dimulai — menunggu seluruh pemain final...");

  const gameStart = Date.now();
  while (stat.finals < stat.joinOk && Date.now() - gameStart < 300_000) await sleep(1_000);

  // health akhir: endpoint harus tetap menjawab cepat
  const ht = Date.now();
  let health = "n/a";
  try {
    const r = await fetch(`${URL}/`, { signal: AbortSignal.timeout(10_000) });
    health = `HTTP ${r.status} dalam ${Date.now() - ht}ms`;
  } catch (e) {
    health = `GAGAL: ${e.message}`;
  }

  console.log("\n=== RINGKASAN UJI BEBAN PRODUKSI ===");
  console.log(`target / join ok        : ${TOTAL} / ${stat.joinOk}`);
  console.log(`terhubung saat start    : ${aliveAtStart}/${stat.joinOk}`);
  console.log(`join RATE_LIMITED       : ${stat.joinRateLimited} (batas 10/menit/IP)`);
  console.log(`join gagal lain         : ${stat.joinOtherFail}`);
  console.log(`connect error / putus   : ${stat.connectErrors} / ${stat.disconnects}`);
  console.log(
    `latensi connect p50/p95 : ${pct(stat.connectMs, 50)}/${pct(stat.connectMs, 95)}ms`
  );
  console.log(`latensi join   p50/p95 : ${pct(stat.joinMs, 50)}/${pct(stat.joinMs, 95)}ms`);
  console.log(
    `latensi answer p50/p95  : ${pct(stat.answerMs, 50)}/${pct(stat.answerMs, 95)}ms ` +
      `(ok=${stat.answerOk}, gagal=${stat.answerFail})`
  );
  for (const [q, first] of [...stat.showFirst.entries()].sort((a, b) => a[0] - b[0])) {
    const last = stat.showLast.get(q);
    console.log(`fan-out soal ${q + 1}         : ${last - first}ms (pemain pertama→terakhir)`);
  }
  console.log(`final diterima           : ${stat.finals}/${stat.joinOk}`);
  console.log(`health akhir             : ${health}`);
  const pass =
    stat.joinOk >= Math.min(TOTAL, 10) &&
    stat.connectErrors === 0 &&
    stat.disconnects === 0 &&
    health.startsWith("HTTP");
  console.log(pass ? "\n=== UJI BEBAN LULUS ===" : "\n=== UJI BEBAN PERLU PERHATIAN ===");
  host.close();
  process.exit(pass ? 0 : 7);
})().catch((e) => {
  console.error("fatal:", e);
  process.exit(9);
});
