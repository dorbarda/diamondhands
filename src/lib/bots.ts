import type { Direction, PriceSource } from "@/lib/types";
import { getUniverseForSource } from "@/lib/universe";

export interface BotPersona {
  handle: string;
  countryCode: string;
  elo: number;
  points: number;
  currentStreak: number;
}

const BOT_POOL: BotPersona[] = [
  { handle: "TokyoTape", countryCode: "JP", elo: 1042, points: 9, currentStreak: 2 },
  { handle: "SambaShort", countryCode: "BR", elo: 988, points: 4, currentStreak: 0 },
  { handle: "SeoulScalp", countryCode: "KR", elo: 1118, points: 17, currentStreak: 4 },
  { handle: "LondonBell", countryCode: "GB", elo: 1024, points: 6, currentStreak: 1 },
  { handle: "BerlinBull", countryCode: "DE", elo: 995, points: 3, currentStreak: 0 },
  { handle: "TelAvivTick", countryCode: "IL", elo: 1086, points: 14, currentStreak: 3 },
  { handle: "TorontoDip", countryCode: "CA", elo: 1012, points: 5, currentStreak: 1 },
  { handle: "SydneySwing", countryCode: "AU", elo: 972, points: 2, currentStreak: 0 },
  { handle: "ParisPut", countryCode: "FR", elo: 1054, points: 11, currentStreak: 2 },
  { handle: "SingaporeGap", countryCode: "SG", elo: 1135, points: 21, currentStreak: 5 },
  { handle: "MadridMomentum", countryCode: "ES", elo: 1004, points: 5, currentStreak: 0 },
  { handle: "MumbaiMacro", countryCode: "IN", elo: 1066, points: 12, currentStreak: 2 },
  { handle: "ZurichCandle", countryCode: "CH", elo: 1094, points: 15, currentStreak: 3 },
  { handle: "StockholmStop", countryCode: "SE", elo: 982, points: 3, currentStreak: 0 },
  { handle: "AustinAlpha", countryCode: "US", elo: 1030, points: 8, currentStreak: 1 },
  { handle: "AmsterdamAsk", countryCode: "NL", elo: 1018, points: 7, currentStreak: 1 },
  { handle: "DubaiDelta", countryCode: "AE", elo: 1072, points: 13, currentStreak: 2 },
  { handle: "BuenosBid", countryCode: "AR", elo: 991, points: 4, currentStreak: 0 },
];

export function pickRandomBotPersona(excludeCountry?: string): BotPersona {
  const candidates = BOT_POOL.filter((b) => b.countryCode !== excludeCountry);
  const pool = candidates.length > 0 ? candidates : BOT_POOL;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function pickBotChoice(
  priceSource: PriceSource,
  avoidSymbol?: string | null,
  avoidDirection?: Direction | null
): { symbol: string; direction: Direction } {
  const assets = getUniverseForSource(priceSource);
  // Bias slightly toward high-energy popular tickers (first 12 in list)
  const popular = assets.slice(0, Math.min(14, assets.length));
  const pool = Math.random() < 0.75 ? popular : assets;

  for (let attempt = 0; attempt < 6; attempt++) {
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    const direction: Direction = Math.random() < 0.62 ? "up" : "down";
    if (!avoidSymbol || chosen.symbol !== avoidSymbol || direction !== avoidDirection) {
      return { symbol: chosen.symbol, direction };
    }
  }

  const fallback = assets[Math.floor(Math.random() * assets.length)];
  return { symbol: fallback.symbol, direction: avoidDirection === "up" ? "down" : "up" };
}

const ADJECTIVES = [
  "Swift",
  "Bold",
  "Calm",
  "Lucky",
  "Sharp",
  "Rapid",
  "Steady",
  "Clever",
  "Nimble",
  "Bright",
  "Keen",
  "Golden",
];

const NOUNS = [
  "Bull",
  "Bear",
  "Ticker",
  "Candle",
  "Tape",
  "Fox",
  "Hawk",
  "Whale",
  "Shark",
  "Pip",
  "Alpha",
  "Delta",
];

export function generateGuestHandle(): string {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const num = Math.floor(10 + Math.random() * 90);
  return `${adj}${noun}${num}`;
}
