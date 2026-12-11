// Peran pemain uji beban: baca PIN dari file state (ditulis loadtest-host.mjs),
// join bergelombang 10/menit/IP (batas kontrak §12 — dari satu IP penuh
// 250 pemain butuh ~25 menit), jawab semua soal, lalu tulis penanda "ready"
// supaya host memulai game. Ukur: latensi connect/join/answer (p50/p95),
// fan-out question:show, RATE_LIMITED, putus-nyambung, stall event-loop,
// dan health akhir. Koneksi dijeda 300ms satu-satu karena 10 TLS handshake
// serentak + ledakan broadcast roster men-sus-kan satu proses >5 dtk dan
// socket kena buang server (pingTimeout 5000, temuan uji #3).
// Pakai: node loadtest-load.mjs [total=250]
import { io } from "socket.io-client";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const URL = "https://siqap-realtime.onrender.com";
const TOTAL = Number(process.argv[2] || 250);

const STATE_DIR = join(process.env.TEMP || ".", "siqap-loadtest");
const PIN_FILE = join(STATE_DIR, "pin.txt");
const READY_FILE = join(STATE_DIR, "ready.txt");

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

// Player sockets kept for survivor counts: runs #3/#4 showed sockets can be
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

let pin = null;

async function connectPlayer(name) {
  const t0 = Date.now();
  // Reconnect + player:rejoin meniru aplikasi asli: storm ping-timeout di
  // produksi membunuh socket sementara (uji #6: 139 putus saat ramp), dan
  // pemain sungguhan pulih lewat rejoin — tanpa ini game hanya terukur pada
  // ~111 hidup, bukan mendekati 250.
  const s = io(URL, {
    transports: ["websocket"],
    reconnection: true,
    reconnectionAttempts: 20,
    reconnectionDelay: 1_000,
    timeout: 30_000,
  });
  let rejoinToken = null;
  s.on("connect", async () => {
    if (!rejoinToken) return; // sambungan pertama: join ditangani di bawah
    const r = await emitAck(s, "player:rejoin", { pin, rejoinToken });
    log(
      r.ack?.ok
        ? `${name} rejoin OK (fase ${r.ack.phase ?? "?"})`
        : `${name} rejoin gagal: ${JSON.stringify(r.ack)}`
    );
  });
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
    rejoinToken = j.ack.rejoinToken ?? null;
    return { ok: true, socket: s, connectMs };
  }
  if (j.ack?.error === "RATE_LIMITED") stat.joinRateLimited++;
  else {
    stat.joinOtherFail++;
    log(`join ditolak ${name}: ${j.ack?.error ?? "tanpa kode error"}`);
  }
  s.close();
  return { ok: false, ms: j.ms, error: j.ack?.error };
}

(async () => {
  mkdirSync(STATE_DIR, { recursive: true });
  const pinWaitStart = Date.now();
  // Terima PIN yang disentuh host dalam 60 dtk terakhir: host menulis file
  // ini tiap 2 dtk selama menunggu ramp, jadi mtime segar = host hidup;
  // file peninggalan host lama justru basi dan ditolak (uji #6).
  const freshWithinMs = 60_000;
  while (!(existsSync(PIN_FILE) && Date.now() - statSync(PIN_FILE).mtimeMs <= freshWithinMs)) {
    if (Date.now() - pinWaitStart > 120_000) {
      log("PIN dari host tidak muncul dalam 120dtk — loadtest-host.mjs jalan?");
      process.exit(2);
    }
    await sleep(500);
  }
  pin = readFileSync(PIN_FILE, "utf8").trim();

  // Pantau stall event-loop: proses ini menerima broadcast roster ratusan
  // socket; stall >1,5 dtk membuat pong terlambat dan socket dibuang server.
  let lastTick = Date.now();
  setInterval(() => {
    const drift = Date.now() - lastTick - 1000;
    if (drift > 1_500) log(`STALL event-loop ${drift}ms`);
    lastTick = Date.now();
  }, 1000);

  log(`PIN ${pin} — target ${TOTAL} pemain, ${Math.ceil(TOTAL / PER_WINDOW)} gelombang`);

  const started = Date.now();
  let joined = 0;
  // Nomor nama per COBAAN, bukan dari jumlah join sukses: satu kegagalan
  // membuat nomor berikutnya menabrak nama yang sudah masuk → NICKNAME_TAKEN
  // bertubi-tubi dan loop tak berujung (bukti uji #5, 2026-12-11).
  let nextName = 1;
  const MAX_WAVES = Math.ceil(TOTAL / PER_WINDOW) + 8;
  for (let wave = 0; wave < MAX_WAVES && joined < TOTAL; wave++) {
    const waveStart = Date.now();
    const batch = Math.min(PER_WINDOW, TOTAL - joined);
    const names = Array.from({ length: batch }, () => `Beban-${nextName++}`);
    const results = await Promise.all(
      names.map((name, i) => sleep(i * 300).then(() => connectPlayer(name)))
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
  if (joined < TOTAL) {
    log(`berhenti di ${joined}/${TOTAL} setelah batas ${MAX_WAVES} gelombang`);
    if (joined < TOTAL * 0.95) {
      log("kurang dari 95% — batal, jangan mulai game setengah jadi");
      process.exit(8);
    }
  }
  log(`join selesai dalam ${((Date.now() - started) / 60_000).toFixed(1)} menit — joinOk=${stat.joinOk}`);
  aliveAtStart = playerSockets.filter((s) => s.connected).length;
  log(`masih terhubung saat start: ${aliveAtStart}/${stat.joinOk}`);

  writeFileSync(READY_FILE, new Date().toISOString());
  log("penanda ready ditulis — host seharusnya mulai game");

  // tunggu final; berhenti kalau tak ada final baru 20 dtk (pemain mati
  // saat game tidak akan mengirim final, jangan tunggu timeout penuh)
  const gameStart = Date.now();
  let lastFinals = -1;
  let lastChange = Date.now();
  while (Date.now() - gameStart < 300_000) {
    if (stat.finals !== lastFinals) {
      lastFinals = stat.finals;
      lastChange = Date.now();
    }
    if (stat.finals >= aliveAtStart) break;
    if (stat.finals > 0 && Date.now() - lastChange > 20_000) break;
    await sleep(1000);
  }

  // health akhir: endpoint harus tetap menjawab cepat
  const ht = Date.now();
  let health = "n/a";
  try {
    const r = await fetch(`${URL}/health`, { signal: AbortSignal.timeout(10_000) });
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
  console.log(`final diterima           : ${stat.finals}/${aliveAtStart} yang hidup`);
  console.log(`health akhir             : ${health}`);
  const pass =
    stat.joinOk >= Math.min(TOTAL, 10) &&
    stat.finals >= aliveAtStart * 0.9 &&
    health.startsWith("HTTP");
  console.log(pass ? "\n=== UJI BEBAN LULUS ===" : "\n=== UJI BEBAN PERLU PERHATIAN ===");
  process.exit(pass ? 0 : 7);
})().catch((e) => {
  console.error("fatal:", e);
  process.exit(9);
});
