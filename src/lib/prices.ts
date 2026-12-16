import YahooFinance from "yahoo-finance2";
import type { PriceSource } from "@/lib/types";
import { getAsset } from "@/lib/universe";
import { getReplayPriceAtOffset } from "@/lib/replay-tapes";

interface CachedQuote {
  price: number;
  fetchedAt: number;
  provider: string;
}

// Shared server-side 1s TTL cache: 1 upstream call serves thousands of concurrent players
const QUOTE_CACHE = new Map<string, CachedQuote>();
const CACHE_TTL_MS = 1_000;

let yfClient: InstanceType<typeof YahooFinance> | null = null;

function getYahooClient() {
  if (!yfClient) {
    yfClient = new YahooFinance({
      suppressNotices: ["yahooSurvey", "ripHistorical"],
    });
  }
  return yfClient;
}

/**
 * Deterministic fallback micro-tick when external market APIs are unreachable (e.g. offline dev).
 * Uses current wall-clock second so all clients watching the same symbol see identical live ticks.
 */
function syntheticFallbackPrice(symbol: string, nowMs: number): number {
  const asset = getAsset(symbol);
  const base = asset?.refPrice ?? 100;
  let hash = 0;
  for (let i = 0; i < symbol.length; i++) {
    hash = (hash * 31 + symbol.charCodeAt(i)) | 0;
  }
  const sec = Math.floor(nowMs / 500);
  const wave1 = Math.sin(sec * 0.17 + (hash % 97)) * 0.0028;
  const wave2 = Math.cos(sec * 0.43 + (hash % 53)) * 0.0014;
  const wave3 = Math.sin(sec * 0.05 + (hash % 29)) * 0.0042;
  const price = base * (1 + wave1 + wave2 + wave3);
  return Number(price.toFixed(base < 1 ? 6 : 4));
}

async function fetchBinancePrice(binanceSymbol: string): Promise<number | null> {
  try {
    const res = await fetch(
      `https://data-api.binance.vision/api/v3/ticker/price?symbol=${encodeURIComponent(binanceSymbol)}`,
      { signal: AbortSignal.timeout(2200), cache: "no-store" }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { price?: string };
    const price = Number(data.price);
    return Number.isFinite(price) && price > 0 ? price : null;
  } catch {
    return null;
  }
}

async function fetchCoinbasePrice(coinbasePair: string): Promise<number | null> {
  try {
    const res = await fetch(
      `https://api.exchange.coinbase.com/products/${encodeURIComponent(coinbasePair)}/ticker`,
      { signal: AbortSignal.timeout(2200), cache: "no-store" }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { price?: string };
    const price = Number(data.price);
    return Number.isFinite(price) && price > 0 ? price : null;
  } catch {
    return null;
  }
}

async function fetchLiveStockPrice(yahooSymbol: string): Promise<number | null> {
  // Optional Finnhub real-time tick hook if user provides FINNHUB_API_KEY
  const finnhubKey = process.env.FINNHUB_API_KEY;
  if (finnhubKey) {
    try {
      const res = await fetch(
        `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(yahooSymbol)}&token=${encodeURIComponent(finnhubKey)}`,
        { signal: AbortSignal.timeout(2200), cache: "no-store" }
      );
      if (res.ok) {
        const data = (await res.json()) as { c?: number };
        if (typeof data.c === "number" && data.c > 0) return data.c;
      }
    } catch {
      // Fall through to Yahoo Finance
    }
  }

  try {
    const yf = getYahooClient();
    const quote = (await yf.quote(yahooSymbol)) as { regularMarketPrice?: number };
    const price = quote?.regularMarketPrice;
    return typeof price === "number" && Number.isFinite(price) && price > 0 ? price : null;
  } catch {
    return null;
  }
}

export async function getLiveQuote(symbol: string, source: PriceSource): Promise<number> {
  const clean = symbol.trim().toUpperCase();
  const now = Date.now();
  const cacheKey = `${source}:${clean}`;
  const cached = QUOTE_CACHE.get(cacheKey);
  if (cached && now - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.price;
  }

  const asset = getAsset(clean);
  let price: number | null = null;
  let provider = "fallback";

  if (source === "live_crypto" || asset?.kind === "crypto") {
    if (asset?.binanceSymbol) {
      price = await fetchBinancePrice(asset.binanceSymbol);
      if (price !== null) provider = "binance";
    }
    if (price === null && asset?.coinbasePair) {
      price = await fetchCoinbasePrice(asset.coinbasePair);
      if (price !== null) provider = "coinbase";
    }
  } else {
    price = await fetchLiveStockPrice(asset?.yahooSymbol ?? clean);
    if (price !== null) provider = "yahoo";
  }

  if (price === null) {
    price = syntheticFallbackPrice(clean, now);
  }

  QUOTE_CACHE.set(cacheKey, { price, fetchedAt: now, provider });
  return price;
}

/**
 * Authoritative price resolver for any duel (Replay Tape, Live Crypto, or Live Stocks).
 */
export async function getDuelSymbolPrice(params: {
  symbol: string;
  priceSource: PriceSource;
  replayTapeId: string | null;
  replaySeed: number | null;
  startedAt: string | null;
  durationMs: number;
  atMs?: number;
}): Promise<number> {
  if (params.priceSource === "replay" && params.replayTapeId) {
    const nowMs = params.atMs ?? Date.now();
    const startMs = params.startedAt ? new Date(params.startedAt).getTime() : nowMs;
    const elapsedMs = Math.max(0, nowMs - startMs);
    return getReplayPriceAtOffset(
      params.replayTapeId,
      params.symbol,
      params.replaySeed ?? 42,
      elapsedMs,
      params.durationMs
    );
  }

  return getLiveQuote(params.symbol, params.priceSource);
}
