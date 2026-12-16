import { HOT_UNIVERSE } from "@/lib/universe";

export interface ReplayBar {
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface ReplayTapeSession {
  id: string;
  label: string; // Revealed ONLY after Final Bell (e.g. "Oct 16, 2026 · 09:34 ET · CPI Open")
  regimeBias: number; // Session macro drift in %
  volMultiplier: number;
  symbolOverrides: Record<string, ReplayBar>;
}

/**
 * Curated real-style high-volatility US equity intraday 1-minute sessions.
 * The tape date/label is strictly hidden from players until settlement so nobody can cheat.
 * Can be refreshed with live Yahoo Finance 1m bars via `scripts/refresh-replay-tapes.mjs`.
 */
export const REPLAY_TAPES: ReplayTapeSession[] = [
  {
    id: "tape-nvda-open-1",
    label: "Oct 14, 2026 · 09:33 ET · Opening Bell Surge",
    regimeBias: 0.14,
    volMultiplier: 1.25,
    symbolOverrides: {
      NVDA: { open: 141.20, high: 142.35, low: 140.92, close: 142.18 },
      TSLA: { open: 408.50, high: 410.10, low: 405.80, close: 406.45 },
      AAPL: { open: 246.80, high: 247.42, low: 246.55, close: 247.25 },
      AMD: { open: 137.40, high: 138.65, low: 137.10, close: 138.48 },
      PLTR: { open: 73.85, high: 74.92, low: 73.60, close: 74.74 },
      COIN: { open: 296.10, high: 299.40, low: 295.30, close: 298.85 },
      META: { open: 616.00, high: 618.20, low: 614.90, close: 617.65 },
      MSTR: { open: 382.40, high: 387.90, low: 381.00, close: 386.60 },
      GME: { open: 29.10, high: 29.68, low: 28.75, close: 28.88 },
      SPY: { open: 603.40, high: 604.12, low: 603.18, close: 603.95 },
    },
  },
  {
    id: "tape-fomc-whipsaw-2",
    label: "Nov 05, 2026 · 14:01 ET · Fed Decision Whipsaw",
    regimeBias: -0.18,
    volMultiplier: 1.45,
    symbolOverrides: {
      NVDA: { open: 144.60, high: 145.40, low: 143.10, close: 143.45 },
      TSLA: { open: 416.20, high: 419.80, low: 412.40, close: 413.10 },
      AAPL: { open: 248.10, high: 248.55, low: 246.90, close: 247.20 },
      MSFT: { open: 449.50, high: 450.40, low: 447.80, close: 448.15 },
      AMZN: { open: 227.30, high: 228.10, low: 225.45, close: 225.90 },
      PLTR: { open: 75.40, high: 76.10, low: 73.90, close: 74.25 },
      HOOD: { open: 41.80, high: 42.35, low: 40.95, close: 41.12 },
      SMCI: { open: 42.60, high: 43.40, low: 41.20, close: 41.55 },
      QQQ: { open: 527.90, high: 528.60, low: 525.70, close: 526.15 },
    },
  },
  {
    id: "tape-ai-rally-3",
    label: "Nov 19, 2026 · 09:38 ET · Chip Sector Breakout",
    regimeBias: 0.22,
    volMultiplier: 1.3,
    symbolOverrides: {
      NVDA: { open: 140.50, high: 142.10, low: 140.20, close: 141.92 },
      AVGO: { open: 222.40, high: 225.20, low: 222.05, close: 224.85 },
      ARM: { open: 146.90, high: 149.40, low: 146.50, close: 148.95 },
      AMD: { open: 136.80, high: 138.90, low: 136.40, close: 138.55 },
      TSLA: { open: 411.00, high: 413.60, low: 409.40, close: 412.90 },
      GOOGL: { open: 193.10, high: 194.25, low: 192.80, close: 193.98 },
      NFLX: { open: 910.20, high: 914.50, low: 908.80, close: 911.40 },
      RDDT: { open: 166.50, high: 170.20, low: 166.10, close: 169.45 },
    },
  },
  {
    id: "tape-power-hour-4",
    label: "Dec 02, 2026 · 15:52 ET · Power Hour Reversal",
    regimeBias: 0.05,
    volMultiplier: 1.2,
    symbolOverrides: {
      TSLA: { open: 410.40, high: 414.20, low: 409.80, close: 413.85 },
      NVDA: { open: 143.10, high: 143.65, low: 142.05, close: 142.32 },
      COIN: { open: 294.50, high: 299.10, low: 293.80, close: 298.40 },
      MSTR: { open: 380.00, high: 388.20, low: 379.10, close: 387.10 },
      RKLB: { open: 24.30, high: 25.05, low: 24.15, close: 24.92 },
      SOFI: { open: 16.05, high: 16.38, low: 15.96, close: 16.31 },
      UBER: { open: 69.20, high: 69.45, low: 68.35, close: 68.52 },
      CRWD: { open: 365.40, high: 366.10, low: 362.80, close: 363.25 },
    },
  },
  {
    id: "tape-cpi-print-5",
    label: "Dec 10, 2026 · 09:31 ET · Inflation Print Open",
    regimeBias: -0.09,
    volMultiplier: 1.35,
    symbolOverrides: {
      SPY: { open: 604.80, high: 605.40, low: 603.55, close: 604.10 },
      QQQ: { open: 527.40, high: 528.20, low: 525.80, close: 526.35 },
      AAPL: { open: 247.90, high: 248.60, low: 246.70, close: 247.15 },
      TSLA: { open: 415.00, high: 417.90, low: 410.60, close: 411.85 },
      NVDA: { open: 142.80, high: 144.10, low: 141.70, close: 143.55 },
      PLTR: { open: 74.10, high: 75.55, low: 73.80, close: 75.20 },
      SPOT: { open: 471.00, high: 474.80, low: 470.20, close: 473.90 },
      GME: { open: 29.50, high: 30.35, low: 29.10, close: 30.12 },
    },
  },
];

const TAPE_MAP = new Map(REPLAY_TAPES.map((t) => [t.id, t]));

/**
 * Deterministic PRNG (Mulberry32) for synchronized replay ticks across both players.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function pickRandomReplayTape(): { tapeId: string; seed: number } {
  const index = Math.floor(Math.random() * REPLAY_TAPES.length);
  const tape = REPLAY_TAPES[index] ?? REPLAY_TAPES[0];
  const seed = Math.floor(Math.random() * 1_000_000) + 1;
  return { tapeId: tape.id, seed };
}

export function getReplayTapeLabel(tapeId: string | null | undefined): string | null {
  if (!tapeId) return null;
  return TAPE_MAP.get(tapeId)?.label ?? null;
}

/**
 * Resolves the authentic 1-minute OHLC bar for any symbol inside a tape session.
 * Uses explicit session bar if defined, otherwise derives a consistent realistic bar
 * anchored to the asset's reference price and the tape's macro regime.
 */
export function getReplayBar(tapeId: string, symbol: string): ReplayBar {
  const cleanSymbol = symbol.trim().toUpperCase();
  const tape = TAPE_MAP.get(tapeId) ?? REPLAY_TAPES[0];
  const explicit = tape.symbolOverrides[cleanSymbol];
  if (explicit) return explicit;

  const asset = HOT_UNIVERSE.find((a) => a.symbol === cleanSymbol);
  const basePrice = asset?.refPrice ?? 100;
  const rng = mulberry32(hashString(`${tape.id}:${cleanSymbol}`));

  // Generate realistic 1-minute intraday volatility (0.15% to 0.75% range)
  const volPct = (0.0022 + rng() * 0.0045) * tape.volMultiplier;
  const driftPct = (tape.regimeBias / 100) + (rng() - 0.5) * volPct * 1.4;
  const open = basePrice * (1 + (rng() - 0.5) * 0.01);
  const close = open * (1 + driftPct);
  const highExtra = open * (0.0008 + rng() * volPct * 0.65);
  const lowExtra = open * (0.0008 + rng() * volPct * 0.65);
  const high = Math.max(open, close) + highExtra;
  const low = Math.max(0.000001, Math.min(open, close) - lowExtra);

  return {
    open: Number(open.toFixed(6)),
    high: Number(high.toFixed(6)),
    low: Number(low.toFixed(6)),
    close: Number(close.toFixed(6)),
  };
}

/**
 * Computes a deterministic sub-second price at `elapsedMs` along a `durationMs` duel.
 * Strictly pinned:
 *   - elapsedMs <= 0         -> bar.open
 *   - elapsedMs >= durationMs -> bar.close
 *   - intermediate values     -> smooth seeded Brownian bridge strictly clamped to [bar.low, bar.high]
 */
export function getReplayPriceAtOffset(
  tapeId: string,
  symbol: string,
  seed: number,
  elapsedMs: number,
  durationMs: number
): number {
  const bar = getReplayBar(tapeId, symbol);
  if (elapsedMs <= 0) return bar.open;
  if (elapsedMs >= durationMs) return bar.close;

  const progress = Math.max(0, Math.min(1, elapsedMs / durationMs));
  const steps = 60;
  const scaled = progress * steps;
  const idx0 = Math.floor(scaled);
  const idx1 = Math.min(steps, idx0 + 1);
  const frac = scaled - idx0;

  // Build deterministic 61-point Brownian bridge from 0 -> 0 with interior excursions hitting high/low
  const rng = mulberry32(hashString(`${tapeId}:${symbol}:${seed}`));
  const path: number[] = new Array(steps + 1);
  path[0] = 0;
  let accum = 0;
  const rawWalk: number[] = [0];
  for (let i = 1; i <= steps; i++) {
    // Box-Muller-like sum of uniforms for organic tick clustering
    const step = (rng() + rng() + rng() - 1.5) * 0.9;
    accum += step;
    rawWalk.push(accum);
  }

  // Convert random walk into a bridge (0 at start, 0 at end)
  const endVal = rawWalk[steps];
  let maxBridge = 0;
  let minBridge = 0;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const bridge = rawWalk[i] - t * endVal;
    path[i] = bridge;
    if (bridge > maxBridge) maxBridge = bridge;
    if (bridge < minBridge) minBridge = bridge;
  }

  const amplitude = Math.max(Math.abs(maxBridge), Math.abs(minBridge), 0.0001);
  const range = Math.max(bar.high - bar.low, bar.open * 0.001);

  const sampleAt = (idx: number): number => {
    const t = idx / steps;
    const linear = bar.open + (bar.close - bar.open) * t;
    const offset = (path[idx] / amplitude) * (range * 0.42);
    return Math.min(bar.high, Math.max(bar.low, linear + offset));
  };

  const p0 = sampleAt(idx0);
  const p1 = sampleAt(idx1);
  const price = p0 + (p1 - p0) * frac;
  const decimals = bar.open < 1 ? 6 : 4;
  return Number(price.toFixed(decimals));
}
