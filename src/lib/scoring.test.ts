import { describe, expect, it } from "vitest";
import {
  computeBpsSpread,
  computeDirectionalReturnPct,
  computeEloDelta,
  determineDuelOutcome,
  evaluateNewAchievements,
  formatReturnPct,
} from "@/lib/scoring";

describe("scoring", () => {
  it("computes directional returns accurately for long (up) and short (down)", () => {
    expect(computeDirectionalReturnPct(100, 101.5, "up")).toBeCloseTo(1.5, 5);
    expect(computeDirectionalReturnPct(100, 98.5, "up")).toBeCloseTo(-1.5, 5);
    expect(computeDirectionalReturnPct(100, 98.5, "down")).toBeCloseTo(1.5, 5);
    expect(computeDirectionalReturnPct(100, 102, "down")).toBeCloseTo(-2.0, 5);
  });

  it("determines winner and respects tie epsilon", () => {
    expect(determineDuelOutcome(0.42, 0.11)).toBe("p1");
    expect(determineDuelOutcome(-0.05, 0.02)).toBe("p2");
    expect(determineDuelOutcome(0.12345, 0.12349)).toBe("draw");
  });

  it("computes basis point spread and Elo rating shifts", () => {
    expect(computeBpsSpread(0.42, 0.11)).toBe(31);
    expect(computeBpsSpread(-0.1, 0.25)).toBe(-35);

    const equalWin = computeEloDelta(1000, 1000, 1);
    const equalLoss = computeEloDelta(1000, 1000, 0);
    expect(equalWin).toBe(12);
    expect(equalLoss).toBe(-12);

    const upsetWin = computeEloDelta(950, 1200, 1);
    expect(upsetWin).toBeGreaterThan(equalWin);
  });

  it("formats returns cleanly with sign and precision", () => {
    expect(formatReturnPct(0.42)).toBe("+0.42%");
    expect(formatReturnPct(-0.18)).toBe("-0.18%");
    expect(formatReturnPct(0.024)).toBe("+0.024%");
    expect(formatReturnPct(0)).toBe("0.00%");
  });

  it("evaluates newly unlocked achievements without duplicates", () => {
    const earned = evaluateNewAchievements({
      won: true,
      direction: "down",
      myReturnPct: 0.62,
      opponentReturnPct: 0.59,
      newStreak: 3,
      uniqueCountriesBeaten: 3,
      priceSource: "live_crypto",
      timeframe: "1h",
      existingCodes: new Set(["first_win"]),
    });

    expect(earned).not.toContain("first_win");
    expect(earned).toContain("bear_hunter");
    expect(earned).toContain("streak_3");
    expect(earned).toContain("photo_finish");
    expect(earned).toContain("big_move");
    expect(earned).toContain("globe_3");
    expect(earned).toContain("crypto_degen");
    expect(earned).toContain("long_game");
  });
});
