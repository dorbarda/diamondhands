import type { AchievementDefinition, Direction, Timeframe } from "@/lib/types";

export interface TimeframeMeta {
  id: Timeframe;
  label: string;
  shortLabel: string;
  durationMs: number;
  points: number;
  isAsync: boolean;
  pickWindowMs: number;
}

export const TIMEFRAME_CONFIG: Record<Timeframe, TimeframeMeta> = {
  "30s": {
    id: "30s",
    label: "30s Blitz",
    shortLabel: "30s",
    durationMs: 30_000,
    points: 1,
    isAsync: false,
    pickWindowMs: 12_000,
  },
  "1m": {
    id: "1m",
    label: "1m Blitz",
    shortLabel: "1m",
    durationMs: 60_000,
    points: 1,
    isAsync: false,
    pickWindowMs: 12_000,
  },
  "1h": {
    id: "1h",
    label: "1h Duel",
    shortLabel: "1h",
    durationMs: 3_600_000,
    points: 2,
    isAsync: true,
    pickWindowMs: 0,
  },
  "1d": {
    id: "1d",
    label: "1d Contest",
    shortLabel: "1d",
    durationMs: 86_400_000,
    points: 3,
    isAsync: true,
    pickWindowMs: 0,
  },
};

export const TIE_EPSILON_PCT = 0.0001; // 0.01 bps

/**
 * Computes directional return in percent (e.g. +0.42 means +0.42%).
 * Long ("up") wins when price rises; Short ("down") wins when price falls.
 */
export function computeDirectionalReturnPct(
  entryPrice: number,
  currentPrice: number,
  direction: Direction
): number {
  if (!Number.isFinite(entryPrice) || entryPrice <= 0 || !Number.isFinite(currentPrice)) {
    return 0;
  }
  const rawPct = ((currentPrice - entryPrice) / entryPrice) * 100;
  const signed = direction === "up" ? rawPct : -rawPct;
  return Number(signed.toFixed(6));
}

export function computeBpsSpread(returnA: number, returnB: number): number {
  return Math.round((returnA - returnB) * 100);
}

export function determineDuelOutcome(
  p1ReturnPct: number,
  p2ReturnPct: number
): "p1" | "p2" | "draw" {
  const diff = p1ReturnPct - p2ReturnPct;
  if (Math.abs(diff) < TIE_EPSILON_PCT) return "draw";
  return diff > 0 ? "p1" : "p2";
}

/**
 * Standard Elo delta for player A against player B.
 */
export function computeEloDelta(
  playerElo: number,
  opponentElo: number,
  score: 1 | 0.5 | 0,
  kFactor = 24
): number {
  const expected = 1 / (1 + Math.pow(10, (opponentElo - playerElo) / 400));
  return Math.round(kFactor * (score - expected));
}

export function formatReturnPct(pct: number | null | undefined): string {
  if (pct === null || pct === undefined || !Number.isFinite(pct)) return "0.00%";
  const sign = pct > 0.00005 ? "+" : pct < -0.00005 ? "" : "";
  const abs = Math.abs(pct);
  const decimals = abs < 0.1 && abs > 0 ? 3 : 2;
  return `${sign}${pct.toFixed(decimals)}%`;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  { code: "first_win", title: "First Blood", description: "Win your very first duel", icon: "🏆" },
  { code: "bear_hunter", title: "Bear Hunter", description: "Win a duel by shorting (DOWN ▼)", icon: "🐻" },
  { code: "streak_3", title: "On Fire", description: "Reach a 3-win streak", icon: "🔥" },
  { code: "streak_5", title: "Unstoppable", description: "Reach a 5-win streak", icon: "⚡" },
  { code: "streak_10", title: "Market Legend", description: "Reach a 10-win streak", icon: "👑" },
  { code: "photo_finish", title: "Photo Finish", description: "Win by less than 5 bps (0.05%)", icon: "📸" },
  { code: "big_move", title: "Moonshot", description: "Win with a +0.50% or bigger move", icon: "🚀" },
  { code: "globe_3", title: "Flag Collector", description: "Beat players from 3 different countries", icon: "💎" },
  { code: "globe_10", title: "Globe Trotter", description: "Beat players from 10 different countries", icon: "🌍" },
  { code: "crypto_degen", title: "24/7 Degen", description: "Win a live 24/7 crypto duel", icon: "₿" },
  { code: "tape_master", title: "Tape Reader", description: "Win a Market Replay Tape duel", icon: "📼" },
  { code: "long_game", title: "Diamond Hands", description: "Win a 1h or 1d async contest", icon: "💎" },
  { code: "giant_killer", title: "Giant Killer", description: "Beat the #1 player's daily pick in a Fade #1 duel", icon: "🗡️" },
];

export interface AchievementEvalInput {
  won: boolean;
  direction: Direction;
  myReturnPct: number;
  opponentReturnPct: number;
  newStreak: number;
  uniqueCountriesBeaten: number;
  priceSource: "live_crypto" | "live_stocks" | "replay";
  timeframe: Timeframe;
  isFadeLeader?: boolean;
  existingCodes: Set<string>;
}

export function evaluateNewAchievements(input: AchievementEvalInput): string[] {
  if (!input.won) return [];
  const earned: string[] = [];
  const check = (code: string, condition: boolean) => {
    if (condition && !input.existingCodes.has(code)) {
      earned.push(code);
    }
  };

  const marginPct = Math.abs(input.myReturnPct - input.opponentReturnPct);

  check("first_win", true);
  check("bear_hunter", input.direction === "down");
  check("streak_3", input.newStreak >= 3);
  check("streak_5", input.newStreak >= 5);
  check("streak_10", input.newStreak >= 10);
  check("photo_finish", marginPct > 0 && marginPct < 0.05);
  check("big_move", input.myReturnPct >= 0.5);
  check("globe_3", input.uniqueCountriesBeaten >= 3);
  check("globe_10", input.uniqueCountriesBeaten >= 10);
  check("crypto_degen", input.priceSource === "live_crypto");
  check("tape_master", input.priceSource === "replay");
  check("long_game", input.timeframe === "1h" || input.timeframe === "1d");
  check("giant_killer", Boolean(input.isFadeLeader));

  return earned;
}
