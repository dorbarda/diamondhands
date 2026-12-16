import { describe, expect, it } from "vitest";
import {
  getReplayBar,
  getReplayPriceAtOffset,
  REPLAY_TAPES,
} from "@/lib/replay-tapes";

describe("replay-tapes", () => {
  it("is 100% deterministic for identical tape, symbol, seed, and offset", () => {
    const tapeId = REPLAY_TAPES[0].id;
    const pA = getReplayPriceAtOffset(tapeId, "NVDA", 12345, 14_500, 30_000);
    const pB = getReplayPriceAtOffset(tapeId, "NVDA", 12345, 14_500, 30_000);
    expect(pA).toBe(pB);
  });

  it("pins exact Open at t=0, exact Close at t=duration, and stays inside [Low, High]", () => {
    const tapeId = REPLAY_TAPES[0].id;
    const bar = getReplayBar(tapeId, "NVDA");

    expect(getReplayPriceAtOffset(tapeId, "NVDA", 777, 0, 30_000)).toBe(bar.open);
    expect(getReplayPriceAtOffset(tapeId, "NVDA", 777, 30_000, 30_000)).toBe(bar.close);

    for (let ms = 0; ms <= 30_000; ms += 500) {
      const price = getReplayPriceAtOffset(tapeId, "NVDA", 777, ms, 30_000);
      expect(price).toBeGreaterThanOrEqual(bar.low - 0.001);
      expect(price).toBeLessThanOrEqual(bar.high + 0.001);
    }
  });

  it("derives valid OHLC bars for every stock in the universe even without explicit override", () => {
    const tapeId = REPLAY_TAPES[1].id;
    const bar = getReplayBar(tapeId, "RKLB");
    expect(bar.high).toBeGreaterThanOrEqual(Math.max(bar.open, bar.close));
    expect(bar.low).toBeLessThanOrEqual(Math.min(bar.open, bar.close));
    expect(bar.low).toBeGreaterThan(0);
  });
});
