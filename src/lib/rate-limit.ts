interface Bucket {
  count: number;
  resetAt: number;
}

const BUCKETS = new Map<string, Bucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

/**
 * Lightweight sliding-window in-memory rate limiter for public game endpoints.
 * Protects matchmaking, invite generation, reactions, and daily picks against viral bot spam.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  nowMs: number = Date.now()
): RateLimitResult {
  // Periodic opportunistic pruning to keep memory bounded under high cardinality
  if (BUCKETS.size > 10_000) {
    for (const [k, b] of BUCKETS.entries()) {
      if (b.resetAt <= nowMs) BUCKETS.delete(k);
    }
  }

  const existing = BUCKETS.get(key);
  if (!existing || existing.resetAt <= nowMs) {
    BUCKETS.set(key, { count: 1, resetAt: nowMs + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      retryAfterSec: 0,
    };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - nowMs) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.count),
    retryAfterSec: 0,
  };
}

export function getRequestIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return (
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("fly-client-ip") ||
    request.headers.get("x-real-ip") ||
    "local"
  );
}
