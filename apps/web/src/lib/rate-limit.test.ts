import { afterEach, describe, it, expect } from "vitest";
import type { NextRequest } from "next/server";
import { clientKey } from "./rate-limit";

/** A minimal stand-in for the header lookup clientKey actually uses. */
function req(headers: Record<string, string>): NextRequest {
  return { headers: new Headers(headers) } as unknown as NextRequest;
}

const env = { ...process.env };
afterEach(() => {
  process.env = { ...env };
});

/**
 * Who a request counts as.
 *
 * Every header naming a client address was written by something, and a rate
 * limiter keyed on one the caller writes is not a rate limiter — it hands out
 * a fresh budget per request. So the question each of these asks is the same:
 * is there anything in front of this server that overwrote the header, and
 * does the code believe it only when there is?
 */
describe("clientKey", () => {
  describe("on Vercel", () => {
    afterEach(() => {
      delete process.env.VERCEL;
    });

    it("reads x-real-ip, which the edge writes and the caller cannot", () => {
      process.env.VERCEL = "1";
      expect(clientKey(req({ "x-real-ip": "203.0.113.9" }))).toBe("203.0.113.9");
    });

    it("prefers it over a forwarded chain the caller has prepended to", () => {
      process.env.VERCEL = "1";
      const key = clientKey(
        req({ "x-real-ip": "203.0.113.9", "x-forwarded-for": "1.1.1.1, 203.0.113.9" }),
      );
      expect(key).toBe("203.0.113.9");
    });
  });

  describe("anywhere else", () => {
    it("ignores x-real-ip, which nothing here guarantees was overwritten", () => {
      // The bypass this closes: `X-Real-IP: <anything>` bought a budget of its
      // own on every request, because the header was believed on faith.
      expect(clientKey(req({ "x-real-ip": "203.0.113.9" }))).toBe("unknown");
    });

    it("takes the hop the one proxy in front appended, not the spoofable first", () => {
      expect(clientKey(req({ "x-forwarded-for": "1.1.1.1, 198.51.100.7" }))).toBe("198.51.100.7");
    });

    it("is stable for a single-value x-forwarded-for", () => {
      expect(clientKey(req({ "x-forwarded-for": "198.51.100.7" }))).toBe("198.51.100.7");
    });

    it("counts back from the right by the number of proxies configured", () => {
      // A CDN in front of a load balancer: the last two entries were written
      // by them, and the caller's real address is the earlier of the two.
      process.env.TRUSTED_PROXY_HOPS = "2";
      const chain = "1.1.1.1, 198.51.100.7, 10.0.0.1";
      expect(clientKey(req({ "x-forwarded-for": chain }))).toBe("198.51.100.7");
    });

    it("believes none of a chain shorter than the proxies it should have crossed", () => {
      // The request did not arrive the way it was meant to, so there is no
      // entry in it that a proxy is known to have written.
      process.env.TRUSTED_PROXY_HOPS = "3";
      expect(clientKey(req({ "x-forwarded-for": "1.1.1.1, 198.51.100.7" }))).toBe("unknown");
    });

    it("believes no header at all when nothing is in front", () => {
      // One budget for everybody: a blunt limiter rather than a defeated one,
      // which is the right way for this to fail.
      process.env.TRUSTED_PROXY_HOPS = "0";
      const key = clientKey(req({ "x-real-ip": "1.1.1.1", "x-forwarded-for": "2.2.2.2" }));
      expect(key).toBe("shared");
    });

    it("falls back to a constant when no address header is present", () => {
      expect(clientKey(req({}))).toBe("unknown");
    });
  });
});
