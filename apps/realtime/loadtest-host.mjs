// Peran host uji beban: buat sesi, tulis PIN ke file state, tunggu penanda
// "ramp selesai" dari loadtest-load.mjs, lalu start game dan catat fase.
// Dipisah dari proses pemain supaya socket host tidak ikut tersendat saat
// menerima broadcast roster ratusan pemain — penyebab gagalnya uji #1-#4
// (host mati ping timeout sebelum host:start sempat dieksekusi).
// Pakai: node loadtest-host.mjs <quizId>
import { io } from "socket.io-client";
import {
  existsSync,
  mkdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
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

const host = io(URL, { transports: ["websocket"], reconnection: false, timeout: 60_000 });
watched(host, "host", Date.now());

const phases = [];
host.on("game:phase", (p) => {
  const phase = p?.phase ?? JSON.stringify(p);
  phases.push(`${new Date().toISOString().slice(11, 19)} ${phase}`);
  log("fase:", phase);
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
  const pin = hc.ack.pin ?? hc.ack.data?.pin;
  writeFileSync(PIN_FILE, String(pin));
  log(`sesi PIN ${pin} — menunggu penanda ramp selesai...`);

  const waitStart = Date.now();
  while (!existsSync(READY_FILE) && Date.now() - waitStart < 40 * 60_000) {
    await sleep(2000);
  }
  if (!existsSync(READY_FILE)) {
    log("penanda ready tidak pernah muncul — ramp gagal?");
    process.exit(5);
  }
  log(`ramp selesai (menunggu ${Math.round((Date.now() - waitStart) / 1000)}dtk) — host:start`);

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
