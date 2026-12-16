import { describe, expect, it } from "vitest";
import { isUsMarketOpen, resolvePriceSource } from "@/lib/market-hours";

describe("market-hours", () => {
  it("detects regular NYSE hours on a weekday (11:00 ET = 16:00 UTC in Dec)", () => {
    const wednesdayOpen = new Date("2026-12-16T16:00:00Z");
    expect(isUsMarketOpen(wednesdayOpen)).toBe(true);
  });

  it("detects pre-market, after-hours, weekends, and US holidays as closed", () => {
    const wednesdayPreMarket = new Date("2026-12-16T12:00:00Z"); // 07:00 ET
    const wednesdayAfterHours = new Date("2026-12-16T22:00:00Z"); // 17:00 ET
    const saturdayNoon = new Date("2026-12-19T17:00:00Z");
    const christmasDay = new Date("2026-12-25T16:00:00Z");

    expect(isUsMarketOpen(wednesdayPreMarket)).toBe(false);
    expect(isUsMarketOpen(wednesdayAfterHours)).toBe(false);
    expect(isUsMarketOpen(saturdayNoon)).toBe(false);
    expect(isUsMarketOpen(christmasDay)).toBe(false);
  });

  it("resolves hybrid 24/7 price sources properly", () => {
    const marketOpen = new Date("2026-12-16T16:00:00Z");
    const marketClosed = new Date("2026-12-19T17:00:00Z");

    expect(resolvePriceSource("auto", "30s", marketOpen)).toBe("live_stocks");
    expect(resolvePriceSource("auto", "30s", marketClosed)).toBe("replay");
    expect(resolvePriceSource("auto", "1h", marketClosed)).toBe("live_crypto");
    expect(resolvePriceSource("crypto", "30s", marketOpen)).toBe("live_crypto");
    expect(resolvePriceSource("replay", "30s", marketOpen)).toBe("replay");
    expect(resolvePriceSource("stocks", "30s", marketClosed)).toBe("replay");
  });
});
