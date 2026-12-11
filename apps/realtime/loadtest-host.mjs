// Peran host uji beban: buat sesi, tulis PIN ke file state, tunggu penanda
// "ramp selesai" dari loadtest-load.mjs, lalu start game dan catat fase.
// Dipisah dari proses pemain supaya socket host tidak ikut tersendat saat
// menerima broadcast roster ratusan pemain. Reconnect + host:rejoin aktif:
// produksi masih jalan dengan pingTimeout 5000 (fix e2b7928 belum ter-deploy),
// jadi socket kena buang pada "storm" ~15-20 dtk (uji #1/#4/#5) — halaman
// host asli pulih lewat rejoin, skrip ini menirunya.
// Pakai: node loadtest-host.mjs <quizId>
import { io } from "socket.io-client";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const URL = "https://siqap-realtime.onrender.com";
const QUIZ_ID = process.argv[2];
if (!QUIZ_ID) {
  console.error("pakai: node loadtest-host.mjs <quizId>");
  process.exit(1);
}

const STATE_DIR = join(process.env.TEMP || ".", "siqap-loadtest");
const PIN_FILE = join(STATE_DIR, "pin.txt");
const READY_FILE = join(STATE_DIR, "ready.txt");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 21), ...a);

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

mkdirSync(STATE_DIR, { recursive: true });
rmSync(PIN_FILE, { force: true });
rmSync(READY_FILE, { force: true });

const host = io(URL, {
  transports: ["websocket"],
  reconnection: true,
  reconnectionAttempts: 60,
  reconnectionDelay: 1_000,
  timeout: 60_000,
});
watched(host, "host", Date.now());

let pin = null;
let hostToken = null;
let attached = false;

const phases = [];
host.on("game:phase", (p) => {
  const phase = p?.phase ?? JSON.stringify(p);
  phases.push(`${new Date().toISOString().slice(11, 19)} ${phase}`);
  log("fase:", phase);
});

// Sambungan ULANG (bukan yang pertama): rejoin pakai token supaya host tetap
// menempel ke sesi setelah socket dibuang server.
host.on("connect", async () => {
  if (!hostToken || !pin) return; // sambungan pertama ditangani di main()
  const r = await emitAck(host, "host:rejoin", { pin, hostToken });
  attached = r.ack?.ok === true;
  log(attached ? "host:rejoin OK setelah reconnect" : `host:rejoin gagal: ${JSON.stringify(r.ack)}`);
});
host.on("disconnect", () => {
  attached = false;
});

(async () => {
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
  hostToken = hc.ack.hostToken ?? hc.ack.data?.hostToken;
  attached = true;
  writeFileSync(PIN_FILE, String(pin));
  log(`sesi PIN ${pin} — menunggu penanda ramp selesai...`);

  const waitStart = Date.now();
  while (!existsSync(READY_FILE) && Date.now() - waitStart < 40 * 60_000) {
    // Sentuh ulang pin.txt tiap siklus: ramp memakai mtime sebagai tanda
    // host masih hidup — kalau host mati, file basi dan ramp menolaknya.
    writeFileSync(PIN_FILE, String(pin));
    await sleep(2000);
  }
  if (!existsSync(READY_FILE)) {
    log("penanda ready tidak pernah muncul — ramp gagal?");
    process.exit(5);
  }
  log(`ramp selesai (menunggu ${Math.round((Date.now() - waitStart) / 1000)}dtk) — host:start`);

  // Pastikan host benar-benar menempel sebelum start (bisa saja baru kena
  // kick dan rejoin masih berjalan).
  const attachWait = Date.now();
  while (!attached && Date.now() - attachWait < 30_000) {
    if (host.connected && !attached) {
      const r = await emitAck(host, "host:rejoin", { pin, hostToken });
      attached = r.ack?.ok === true;
      if (attached) log("host:rejoin OK (manual)");
    }
    await sleep(1000);
  }
  if (!attached) {
    log("host tidak menempel (rejoin gagal) — batal start");
    process.exit(7);
  }

  const st = await emitAck(host, "host:start", { pin });
  if (!st.ack?.ok) {
    log("host:start gagal:", JSON.stringify(st.ack));
    process.exit(4);
  }
  log(`host:start di-ack dalam ${st.ms}ms — game berjalan`);

  const gameStart = Date.now();
  let podium = false;
  while (Date.now() - gameStart < 360_000) {
    if (phases.some((x) => x.includes("PODIUM"))) {
      podium = true;
      break;
    }
    await sleep(1000);
  }

  console.log("\n=== RINGKASAN SISI HOST ===");
  console.log(`PIN                 : ${pin}`);
  console.log(`host:start di-ack   : ${st.ms}ms`);
  console.log(`PODIUM tercapai     : ${podium}`);
  console.log(`fase tercatat (${phases.length}):`);
  for (const p of phases) console.log(`  ${p}`);
  host.close();
  process.exit(podium ? 0 : 6);
})().catch((e) => {
  console.error("fatal:", e);
  process.exit(9);
});
