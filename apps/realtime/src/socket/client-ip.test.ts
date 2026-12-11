import { describe, expect, it } from "vitest";
import { clientIpOf, isPrivateOrReserved } from "./client-ip.js";

const hs = (address: string, xff?: string | string[]) => ({
  address,
  headers: xff === undefined ? {} : { "x-forwarded-for": xff },
});

describe("clientIpOf", () => {
  it("returns a single public X-Forwarded-For entry", () => {
    expect(clientIpOf(hs("10.0.0.5", "203.0.113.7"))).toBe("203.0.113.7");
  });

  it("takes the appended (last) entry when a client prepended a spoof", () => {
    expect(clientIpOf(hs("10.0.0.5", "8.8.8.8, 198.51.100.20"))).toBe("198.51.100.20");
  });

  it("skips private proxy hops in a multi-proxy chain", () => {
    expect(clientIpOf(hs("10.0.0.5", "198.51.100.20, 10.1.2.3"))).toBe("198.51.100.20");
  });

  it("accepts the header as an array", () => {
    expect(clientIpOf(hs("10.0.0.5", ["198.51.100.20"]))).toBe("198.51.100.20");
  });

  it("falls back to handshake.address without the header", () => {
    expect(clientIpOf(hs("192.0.2.1"))).toBe("192.0.2.1");
  });

  it("falls back when every entry is private", () => {
    expect(clientIpOf(hs("192.0.2.1", "10.0.0.5, 172.16.0.9"))).toBe("192.0.2.1");
  });

  it("falls back to unknown when nothing is usable", () => {
    expect(clientIpOf({ address: undefined, headers: {} })).toBe("unknown");
  });
});

describe("isPrivateOrReserved", () => {
  it("classifies proxy and local ranges", () => {
    expect(isPrivateOrReserved("10.1.2.3")).toBe(true);
    expect(isPrivateOrReserved("127.0.0.1")).toBe(true);
    expect(isPrivateOrReserved("172.20.0.1")).toBe(true);
    expect(isPrivateOrReserved("192.168.1.1")).toBe(true);
    expect(isPrivateOrReserved("100.64.0.1")).toBe(true);
    expect(isPrivateOrReserved("::1")).toBe(true);
    expect(isPrivateOrReserved("fd00::1")).toBe(true);
    expect(isPrivateOrReserved("fe80::1")).toBe(true);
    expect(isPrivateOrReserved("::ffff:10.0.0.1")).toBe(true);
  });

  it("classifies public addresses as usable clients", () => {
    expect(isPrivateOrReserved("203.0.113.7")).toBe(false);
    expect(isPrivateOrReserved("198.51.100.20")).toBe(false);
    expect(isPrivateOrReserved("2001:db8::1")).toBe(false);
  });
});
