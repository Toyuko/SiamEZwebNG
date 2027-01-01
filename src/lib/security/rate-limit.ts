/**
 * Platform 2.1 — lightweight in-memory rate limiter (Phase 8).
 * Suitable for single-node / serverless warm instances. For multi-region
 * production, swap for Redis/Upstash using the same interface.
 */

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
};

type Bucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();

/** Evict expired buckets so a warm instance does not grow memory per unique IP. */
const SWEEP_EVERY = 500;
const MAX_BUCKETS = 50_000;
let callsSinceSweep = 0;

function sweepExpired(now: number) {
  callsSinceSweep = 0;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
  // Hard cap as a last resort (e.g. spoofed X-Forwarded-For floods): drop oldest entries.
  if (buckets.size > MAX_BUCKETS) {
    const excess = buckets.size - MAX_BUCKETS;
    let i = 0;
    for (const key of buckets.keys()) {
      if (i++ >= excess) break;
      buckets.delete(key);
    }
  }
}

/** Test hook: number of live buckets. */
export function __rateLimitBucketCount(): number {
  return buckets.size;
}

/** Best-effort client key from request headers / IP. */
export function clientKeyFromRequest(request: Request, prefix: string): string {
  return clientKeyFromHeaders(request.headers, prefix);
}

/** Same as clientKeyFromRequest, for server actions (`await headers()`). */
export function clientKeyFromHeaders(
  headers: Pick<Headers, "get">,
  prefix: string
): string {
  const forwarded = headers.get("x-forwarded-for");
  const ip =
    forwarded?.split(",")[0]?.trim() ||
    headers.get("x-real-ip") ||
    "unknown";
  return `${prefix}:${ip}`;
}

/**
 * Sliding fixed-window limiter.
 * @param key unique bucket key (include route + IP)
 * @param limit max hits per window
 * @param windowMs window length
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  if (++callsSinceSweep >= SWEEP_EVERY) sweepExpired(now);
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: Math.max(0, limit - 1), retryAfterSec: 0 };
  }

  if (existing.count >= limit) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.count),
    retryAfterSec: 0,
  };
}

export function rateLimitResponse(retryAfterSec: number): Response {
  return new Response(
    JSON.stringify({
      success: false,
      error: "Too many requests. Please try again shortly.",
    }),
    {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": String(retryAfterSec),
      },
    }
  );
}

/** Test helper — clear buckets between unit tests. */
export function resetRateLimitBucketsForTests(): void {
  buckets.clear();
}
