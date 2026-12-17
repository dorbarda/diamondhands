import type { MarketMode, PriceSource, Timeframe } from "@/lib/types";

// Major NYSE/NASDAQ full-day holidays (YYYY-MM-DD in America/New_York)
const US_MARKET_HOLIDAYS = new Set<string>([
  "2026-01-01",
  "2026-01-19",
  "2026-02-16",
  "2026-04-03",
  "2026-05-25",
  "2026-06-19",
  "2026-07-03",
  "2026-09-07",
  "2026-11-26",
  "2026-12-25",
  "2027-01-01",
  "2027-01-18",
  "2027-02-15",
  "2027-03-26",
  "2027-05-31",
  "2027-06-18",
  "2027-07-05",
  "2027-09-06",
  "2027-11-25",
  "2027-12-24",
]);

export interface UsMarketStatus {
  isOpen: boolean;
  label: string;
  etDate: string;
  etTime: string;
}

/**
 * Checks whether NYSE/NASDAQ regular trading hours (Mon-Fri 09:30-16:00 ET) are open.
 */
export function getUsMarketStatus(now: Date = new Date()): UsMarketStatus {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const parts = Object.fromEntries(
    formatter.formatToParts(now).map((p) => [p.type, p.value])
  );

  const etDate = `${parts.year}-${parts.month}-${parts.day}`;
  const weekday = parts.weekday;
  const hour = Number(parts.hour === "24" ? 0 : parts.hour);
  const minute = Number(parts.minute);
  const minutesSinceMidnight = hour * 60 + minute;
  const etTime = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")} ET`;

  const isWeekend = weekday === "Sat" || weekday === "Sun";
  const isHoliday = US_MARKET_HOLIDAYS.has(etDate);
  const isRegularHours = minutesSinceMidnight >= 9 * 60 + 30 && minutesSinceMidnight < 16 * 60;

  if (isWeekend) {
    return { isOpen: false, label: "US Markets Closed (Weekend)", etDate, etTime };
  }
  if (isHoliday) {
    return { isOpen: false, label: "US Markets Closed (Holiday)", etDate, etTime };
  }
  if (!isRegularHours) {
    return { isOpen: false, label: "US Markets After-Hours", etDate, etTime };
  }
  return { isOpen: true, label: "NYSE / NASDAQ Live", etDate, etTime };
}

export function isUsMarketOpen(now: Date = new Date()): boolean {
  return getUsMarketStatus(now).isOpen;
}

/**
 * Resolves the authoritative price source based on the player's selected market mode,
 * timeframe, and whether US stock markets are currently open.
 */
export function resolvePriceSource(
  marketMode: MarketMode,
  timeframe: Timeframe,
  now: Date = new Date()
): PriceSource {
  if (marketMode === "crypto") return "live_crypto";
  if (marketMode === "replay") return "replay";

  const marketOpen = isUsMarketOpen(now);

  if (marketMode === "stocks") {
    return marketOpen ? "live_stocks" : "replay";
  }

  // marketMode === "auto"
  if (marketOpen) {
    return "live_stocks";
  }

  // When US markets are closed:
  // - 30s / 1m blitz defaults to exciting real historical Replay Tape (stocks!)
  // - 1h / 1d async defaults to 24/7 live crypto so prices genuinely evolve over hours/days
  if (timeframe === "1h" || timeframe === "1d") {
    return "live_crypto";
  }
  return "replay";
}

export function getPriceSourceBadge(source: PriceSource): {
  label: string;
  shortLabel: string;
  tone: "live" | "crypto" | "replay";
} {
  switch (source) {
    case "live_stocks":
      return { label: "LIVE US STOCKS", shortLabel: "LIVE", tone: "live" };
    case "live_crypto":
      return { label: "CRYPTO 24/7 LIVE", shortLabel: "24/7", tone: "crypto" };
    case "replay":
      return { label: "HISTORICAL TAPE", shortLabel: "HIST TAPE", tone: "replay" };
  }
}
