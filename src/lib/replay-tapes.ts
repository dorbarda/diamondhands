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
  {
    id: "tape-nvda-earnings-6",
    label: "Aug 28, 2026 · 09:32 ET · NVDA Earnings Gap",
    regimeBias: 0.28,
    volMultiplier: 1.55,
    symbolOverrides: {
      NVDA: { open: 136.40, high: 138.95, low: 135.80, close: 138.42 },
      AMD: { open: 134.10, high: 136.30, low: 133.90, close: 135.85 },
      SMCI: { open: 44.20, high: 45.65, low: 43.95, close: 45.22 },
      AVGO: { open: 219.50, high: 222.40, low: 219.10, close: 221.95 },
      ARM: { open: 144.80, high: 147.20, low: 144.30, close: 146.70 },
    },
  },
  {
    id: "tape-jobs-friday-7",
    label: "Sep 04, 2026 · 09:31 ET · Payrolls Surprise",
    regimeBias: -0.21,
    volMultiplier: 1.4,
    symbolOverrides: {
      SPY: { open: 598.20, high: 598.60, low: 596.40, close: 596.75 },
      QQQ: { open: 521.10, high: 521.70, low: 518.90, close: 519.35 },
      TSLA: { open: 405.80, high: 406.90, low: 401.10, close: 402.05 },
      PLTR: { open: 71.90, high: 72.30, low: 70.65, close: 70.92 },
    },
  },
  {
    id: "tape-quad-witch-8",
    label: "Sep 18, 2026 · 15:56 ET · Quad Witching Imbalance",
    regimeBias: 0.11,
    volMultiplier: 1.38,
    symbolOverrides: {
      AAPL: { open: 244.50, high: 245.85, low: 244.10, close: 245.62 },
      MSFT: { open: 446.20, high: 448.10, low: 445.70, close: 447.80 },
      META: { open: 611.40, high: 614.20, low: 610.80, close: 613.55 },
      AMZN: { open: 224.80, high: 226.40, low: 224.40, close: 225.95 },
    },
  },
  {
    id: "tape-tsla-delivery-9",
    label: "Oct 02, 2026 · 09:35 ET · EV Delivery Beat",
    regimeBias: 0.19,
    volMultiplier: 1.5,
    symbolOverrides: {
      TSLA: { open: 412.00, high: 418.40, low: 411.20, close: 417.35 },
      RKLB: { open: 23.80, high: 24.45, low: 23.65, close: 24.28 },
      UBER: { open: 68.50, high: 69.35, low: 68.20, close: 69.12 },
    },
  },
  {
    id: "tape-crypto-proxy-10",
    label: "Oct 21, 2026 · 10:04 ET · Bitcoin ETF Breakout",
    regimeBias: 0.24,
    volMultiplier: 1.6,
    symbolOverrides: {
      MSTR: { open: 374.00, high: 383.80, low: 373.20, close: 382.15 },
      COIN: { open: 291.40, high: 298.20, low: 290.80, close: 297.10 },
      HOOD: { open: 40.90, high: 41.95, low: 40.75, close: 41.78 },
      PLTR: { open: 72.60, high: 73.70, low: 72.40, close: 73.45 },
    },
  },
  {
    id: "tape-tech-flush-11",
    label: "Oct 29, 2026 · 11:18 ET · Midday Yield Spike",
    regimeBias: -0.25,
    volMultiplier: 1.48,
    symbolOverrides: {
      NVDA: { open: 145.10, high: 145.40, low: 142.85, close: 143.12 },
      META: { open: 619.00, high: 619.80, low: 614.20, close: 615.05 },
      GOOGL: { open: 194.60, high: 194.90, low: 192.40, close: 192.85 },
      NFLX: { open: 916.40, high: 917.50, low: 909.80, close: 910.95 },
    },
  },
  {
    id: "tape-meme-squeeze-12",
    label: "Nov 12, 2026 · 10:42 ET · Retail Short Squeeze",
    regimeBias: 0.31,
    volMultiplier: 1.7,
    symbolOverrides: {
      GME: { open: 28.40, high: 29.95, low: 28.25, close: 29.68 },
      RDDT: { open: 164.20, high: 169.40, low: 163.90, close: 168.55 },
      SOFI: { open: 15.80, high: 16.32, low: 15.72, close: 16.21 },
      HOOD: { open: 41.20, high: 42.40, low: 41.05, close: 42.18 },
    },
  },
  {
    id: "tape-cloud-beat-13",
    label: "Nov 17, 2026 · 09:36 ET · Cloud AI Guidance",
    regimeBias: 0.16,
    volMultiplier: 1.28,
    symbolOverrides: {
      MSFT: { open: 447.80, high: 451.20, low: 447.40, close: 450.55 },
      AMZN: { open: 226.10, high: 228.50, low: 225.80, close: 227.92 },
      CRWD: { open: 363.20, high: 367.80, low: 362.50, close: 366.95 },
      PLTR: { open: 74.00, high: 75.40, low: 73.75, close: 75.08 },
    },
  },
  {
    id: "tape-vix-spike-14",
    label: "Nov 24, 2026 · 13:45 ET · Volatility Flash Dip",
    regimeBias: -0.29,
    volMultiplier: 1.62,
    symbolOverrides: {
      SPY: { open: 605.10, high: 605.30, low: 602.80, close: 603.15 },
      TSLA: { open: 418.20, high: 418.90, low: 411.50, close: 412.60 },
      MSTR: { open: 386.40, high: 387.20, low: 377.10, close: 378.85 },
      COIN: { open: 299.00, high: 299.60, low: 293.20, close: 294.15 },
    },
  },
  {
    id: "tape-black-friday-15",
    label: "Nov 27, 2026 · 12:52 ET · Holiday Thin Tape",
    regimeBias: 0.08,
    volMultiplier: 1.15,
    symbolOverrides: {
      AMZN: { open: 228.40, high: 229.85, low: 228.10, close: 229.52 },
      AAPL: { open: 247.60, high: 248.45, low: 247.35, close: 248.20 },
      SPOT: { open: 472.10, high: 475.40, low: 471.60, close: 474.80 },
    },
  },
  {
    id: "tape-semis-rotation-16",
    label: "Dec 01, 2026 · 10:15 ET · Semis Rotation",
    regimeBias: -0.14,
    volMultiplier: 1.35,
    symbolOverrides: {
      NVDA: { open: 143.80, high: 144.30, low: 142.10, close: 142.45 },
      AMD: { open: 138.90, high: 139.40, low: 136.85, close: 137.20 },
      AVGO: { open: 224.20, high: 226.40, low: 223.90, close: 225.95 },
      ARM: { open: 148.40, high: 148.90, low: 146.30, close: 146.75 },
    },
  },
  {
    id: "tape-powell-qna-17",
    label: "Dec 04, 2026 · 14:33 ET · Powell Press Conference",
    regimeBias: 0.26,
    volMultiplier: 1.58,
    symbolOverrides: {
      QQQ: { open: 525.80, high: 528.90, low: 525.10, close: 528.35 },
      NVDA: { open: 141.90, high: 144.40, low: 141.40, close: 143.95 },
      TSLA: { open: 413.50, high: 419.20, low: 412.80, close: 418.40 },
      PLTR: { open: 73.50, high: 75.20, low: 73.25, close: 74.92 },
    },
  },
  {
    id: "tape-closing-cross-18",
    label: "Dec 07, 2026 · 15:58 ET · MOC Buy Imbalance",
    regimeBias: 0.13,
    volMultiplier: 1.25,
    symbolOverrides: {
      SPY: { open: 604.20, high: 605.35, low: 604.05, close: 605.12 },
      AAPL: { open: 247.10, high: 248.20, low: 246.95, close: 248.05 },
      MSFT: { open: 448.60, high: 450.10, low: 448.40, close: 449.85 },
    },
  },
  {
    id: "tape-space-defense-19",
    label: "Dec 08, 2026 · 09:44 ET · Defense & Space Momentum",
    regimeBias: 0.21,
    volMultiplier: 1.44,
    symbolOverrides: {
      RKLB: { open: 24.10, high: 25.18, low: 24.02, close: 24.98 },
      PLTR: { open: 74.40, high: 76.10, low: 74.20, close: 75.85 },
      CRWD: { open: 364.80, high: 368.10, low: 364.20, close: 367.40 },
    },
  },
  {
    id: "tape-ppi-whip-20",
    label: "Dec 11, 2026 · 09:32 ET · PPI Reversal Open",
    regimeBias: -0.16,
    volMultiplier: 1.42,
    symbolOverrides: {
      TSLA: { open: 417.00, high: 418.50, low: 412.60, close: 413.40 },
      NVDA: { open: 144.20, high: 144.85, low: 142.60, close: 143.05 },
      SMCI: { open: 43.10, high: 43.65, low: 41.70, close: 42.02 },
    },
  },
  {
    id: "tape-mega-cap-bid-21",
    label: "Dec 12, 2026 · 11:02 ET · Mag-7 Bid Wave",
    regimeBias: 0.17,
    volMultiplier: 1.22,
    symbolOverrides: {
      META: { open: 615.20, high: 618.90, low: 614.90, close: 618.25 },
      GOOGL: { open: 193.40, high: 195.20, low: 193.15, close: 194.88 },
      AMZN: { open: 226.90, high: 228.75, low: 226.60, close: 228.40 },
      NFLX: { open: 912.00, high: 917.80, low: 911.20, close: 916.50 },
    },
  },
  {
    id: "tape-afternoon-fade-22",
    label: "Dec 14, 2026 · 14:15 ET · Afternoon Trend Fade",
    regimeBias: -0.19,
    volMultiplier: 1.33,
    symbolOverrides: {
      RDDT: { open: 168.40, high: 169.10, low: 164.80, close: 165.45 },
      COIN: { open: 297.20, high: 298.10, low: 292.60, close: 293.50 },
      MSTR: { open: 384.50, high: 385.80, low: 377.40, close: 378.90 },
    },
  },
  {
    id: "tape-santa-rally-23",
    label: "Dec 15, 2026 · 09:34 ET · Year-End Melt-Up",
    regimeBias: 0.23,
    volMultiplier: 1.36,
    symbolOverrides: {
      NVDA: { open: 142.10, high: 144.30, low: 141.85, close: 143.92 },
      TSLA: { open: 414.20, high: 419.60, low: 413.70, close: 418.85 },
      PLTR: { open: 74.80, high: 76.45, low: 74.60, close: 76.12 },
      SOFI: { open: 16.15, high: 16.58, low: 16.08, close: 16.49 },
    },
  },
  {
    id: "tape-gamma-pin-24",
    label: "Dec 16, 2026 · 15:40 ET · 0DTE Gamma Squeeze",
    regimeBias: 0.15,
    volMultiplier: 1.52,
    symbolOverrides: {
      SPY: { open: 604.60, high: 606.20, low: 604.30, close: 605.95 },
      QQQ: { open: 527.10, high: 529.80, low: 526.75, close: 529.30 },
      NVDA: { open: 143.40, high: 145.65, low: 143.05, close: 145.28 },
      GME: { open: 29.20, high: 30.15, low: 29.05, close: 29.88 },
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
