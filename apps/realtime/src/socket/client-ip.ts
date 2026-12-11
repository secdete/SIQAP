/**
 * Client IP for the CONTRACT §12 join limiter (10 player:join per minute
 * per IP).
 *
 * Behind Render's router, socket.handshake.address is the proxy's address —
 * shared by every client — so keying the limiter on it would count an entire
 * event as one source: 10 joins/minute TOTAL for the whole room (load test
 * finding, 2026-12-11). X-Forwarded-For carries the real client: a trusted
 * proxy APPENDS what it saw, and a client can only prepend spoofed entries,
 * so walk right-to-left and skip private/proxy hops.
 */
export function clientIpOf(handshake: {
  address?: string;
  headers: Record<string, string | string[] | undefined>;
}): string {
  const raw = handshake.headers["x-forwarded-for"];
  const header = Array.isArray(raw) ? raw.join(",") : raw;
  if (header) {
    const entries = header.split(",").map((s) => s.trim()).filter(Boolean);
    for (let i = entries.length - 1; i >= 0; i--) {
      if (!isPrivateOrReserved(entries[i])) return entries[i];
    }
  }
  return handshake.address || "unknown";
}

/**
 * Private, loopback, link-local and multicast ranges are proxy or local
 * hops, never a real client worth keying a limiter on. Unparseable values
 * count as private so the walk skips them.
 */
export function isPrivateOrReserved(ip: string): boolean {
  // IPv4-mapped IPv6 (::ffff:10.0.0.1) — judge the embedded IPv4.
  const v4 = ip.includes(":") && ip.includes(".") ? ip.slice(ip.lastIndexOf(":") + 1) : ip;

  if (v4.includes(":")) {
    const lower = v4.toLowerCase();
    return (
      lower === "::1" || // loopback
      lower.startsWith("fc") || // unique-local fc00::/7
      lower.startsWith("fd") ||
      /^fe[89ab]/.test(lower) // link-local fe80::/10
    );
  }

  const parts = v4.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // CGNAT — typical proxy internals
    (a === 169 && b === 254) || // link-local
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    a >= 224 // multicast + reserved
  );
}
