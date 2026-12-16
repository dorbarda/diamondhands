import { describe, expect, it } from "vitest";
import { checkRateLimit } from "@/lib/rate-limit";

describe("rate-limit", () => {
  it("allows requests up to limit and blocks excess until window resets", () => {
    const key = `test-bucket-${Math.random()}`;
    const t0 = 1_000_000;

    expect(checkRateLimit(key, 3, 10_000, t0)).toEqual({
      allowed: true,
      remaining: 2,
      retryAfterSec: 0,
    });
    expect(checkRateLimit(key, 3, 10_000, t0 + 100)).toEqual({
      allowed: true,
      remaining: 1,
      retryAfterSec: 0,
    });
    expect(checkRateLimit(key, 3, 10_000, t0 + 200)).toEqual({
      allowed: true,
      remaining: 0,
      retryAfterSec: 0,
    });

    const blocked = checkRateLimit(key, 3, 10_000, t0 + 300);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThanOrEqual(9);

    // After window elapses, bucket resets cleanly
    const afterReset = checkRateLimit(key, 3, 10_000, t0 + 10_001);
    expect(afterReset.allowed).toBe(true);
    expect(afterReset.remaining).toBe(2);
  });
});
