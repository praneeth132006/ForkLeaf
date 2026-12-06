import "server-only";
import type { NextRequest } from "next/server";
import { ApiError } from "@/lib/api-helpers";
import { resetMemoryStore, sharedStore } from "@/lib/shared-store";

/**
 * A small fixed-window rate limiter.
 *
 * Counted in the shared store (`lib/shared-store`) when one is configured, so
 * every server instance enforces the same budget; otherwise, and whenever the
 * store cannot be reached, in this instance's memory — a brake rather than a
 * guarantee, since serverless hosts run several instances. The routes it
 * guards are already behind a session and GitHub's own limits; what it adds
 * is a ceiling on how much of somebody's GitHub quota, or the server's
 * compute, a runaway or hostile client can spend.
 */

export interface RateLimitOptions {
  /** Distinct bucket name, so different routes do not share a budget. */
  name: string;
  limit: number;
  windowMs: number;
}

/**
 * How many proxies stand between a caller and this server.
 *
 * Every header naming a client IP is written by something. On Vercel the edge
 * writes `x-real-ip` and throws away whatever the caller sent, which is what
 * makes it worth reading there. In front of a plain `next start`, or behind a
 * proxy that passes client headers through, it is a string the caller chose —
 * and a rate limiter keyed on a string the caller chooses is not a rate
 * limiter. `X-Real-IP: <anything>` bought a fresh budget on every request.
 *
 * `x-forwarded-for` is a chain, and only its right-hand end is trustworthy:
 * each proxy appends the address it saw, so the last `n` entries were written
 * by the `n` proxies in front of this server and the rest is whatever the
 * caller prepended. With one proxy — nginx, Caddy, a load balancer, the usual
 * deployment — the rightmost entry is the caller's real address. With two,
 * it is the second from the right, and so on; reading the wrong one either
 * buckets everybody together or hands the caller the pen again.
 *
 * So the count is configuration rather than a guess:
 *
 *   TRUSTED_PROXY_HOPS=1   one proxy in front (the default, and the common case)
 *   TRUSTED_PROXY_HOPS=2   a CDN in front of a load balancer, say
 *   TRUSTED_PROXY_HOPS=0   nothing in front — no header is believed at all
 *
 * Zero is the honest answer for a server reachable directly: there is no
 * trustworthy source, so every caller shares one budget. That is a blunt
 * limiter rather than a defeated one, which is the right way for this to fail.
 */
function trustedHops(): number {
  const configured = Number(process.env.TRUSTED_PROXY_HOPS);
  return Number.isInteger(configured) && configured >= 0 ? configured : 1;
}

/**
 * Best-effort client identity, from headers this deployment can believe.
 */
export function clientKey(request: NextRequest): string {
  // Set by the platform, which discards any the caller sent. `VERCEL` comes
  // from the environment and is not reachable from a request.
  if (process.env.VERCEL) {
    const realIp = request.headers.get("x-real-ip")?.trim();
    if (realIp) return realIp;
  }

  const hops = trustedHops();
  if (hops === 0) return "shared";

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const chain = forwarded
      .split(",")
      .map((hop) => hop.trim())
      .filter(Boolean);
    // The entry written by the proxy nearest this server: with `n` of them in
    // front, that is the nth from the right. Anything further left the caller
    // may have written. A chain shorter than the configured depth means the
    // request did not come through the proxies it was meant to, so none of it
    // is believed.
    const trusted = chain.length >= hops ? chain[chain.length - hops] : undefined;
    if (trusted) return trusted;
  }

  return "unknown";
}

/** Throws a 429 when the caller is over budget. */
export async function enforceRateLimit(
  request: NextRequest,
  options: RateLimitOptions,
): Promise<void> {
  const { count, resetAt } = await sharedStore().hit(
    `${options.name}:${clientKey(request)}`,
    options.windowMs,
  );
  if (count > options.limit) {
    const seconds = Math.max(1, Math.ceil((resetAt - Date.now()) / 1000));
    throw new ApiError(
      429,
      "rate-limited",
      `Too many requests. Try again in ${seconds} second${seconds === 1 ? "" : "s"}.`,
    );
  }
}

/** For tests: forget every counter kept in memory. */
export function resetRateLimits(): void {
  resetMemoryStore();
}
