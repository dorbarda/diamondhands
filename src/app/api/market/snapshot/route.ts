import { NextResponse } from "next/server";
import YahooFinance from "yahoo-finance2";
import type { MarketSnapshotQuote } from "@/lib/types";
import { getAsset } from "@/lib/universe";

const SNAPSHOT_SYMBOLS = [
  "NVDA",
  "TSLA",
  "BTC",
  "PLTR",
  "SOL",
  "AAPL",
  "MSTR",
  "ETH",
  "META",
  "AMZN",
  "COIN",
  "LLY",
  "AVGO",
  "XRP",
  "RKLB",
  "GLD",
  "DOGE",
  "SPY",
];

let cachedSnapshot: { quotes: Record<string, MarketSnapshotQuote>; fetchedAt: number } | null =
  null;
const SNAPSHOT_TTL_MS = 30_000;

let yfClient: InstanceType<typeof YahooFinance> | null = null;
function getYf() {
  if (!yfClient) {
    yfClient = new YahooFinance({ suppressNotices: ["yahooSurvey", "ripHistorical"] });
  }
  return yfClient;
}

async function fetchCrypto24h(binanceSymbol: string): Promise<{ price: number; changePct: number } | null> {
  try {
    const res = await fetch(
      `https://data-api.binance.vision/api/v3/ticker/24hr?symbol=${encodeURIComponent(binanceSymbol)}`,
      { signal: AbortSignal.timeout(2200), cache: "no-store" }
    );
    if (!res.ok) return null;
    const d = (await res.json()) as { lastPrice?: string; priceChangePercent?: string };
    const price = Number(d.lastPrice);
    const changePct = Number(d.priceChangePercent);
    if (Number.isFinite(price) && price > 0 && Number.isFinite(changePct)) {
      return { price, changePct: Number(changePct.toFixed(2)) };
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchStockSnapshot(yahooSymbol: string): Promise<{ price: number; changePct: number } | null> {
  try {
    const quote = (await getYf().quote(yahooSymbol)) as {
      regularMarketPrice?: number;
      regularMarketChangePercent?: number;
    };
    const price = quote?.regularMarketPrice;
    const changePct = quote?.regularMarketChangePercent;
    if (typeof price === "number" && Number.isFinite(price) && price > 0) {
      return {
        price,
        changePct:
          typeof changePct === "number" && Number.isFinite(changePct)
            ? Number(changePct.toFixed(2))
            : 0,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function GET() {
  const now = Date.now();
  if (cachedSnapshot && now - cachedSnapshot.fetchedAt < SNAPSHOT_TTL_MS) {
    return NextResponse.json({
      quotes: cachedSnapshot.quotes,
      asOf: new Date(cachedSnapshot.fetchedAt).toISOString(),
    });
  }

  const entries = await Promise.all(
    SNAPSHOT_SYMBOLS.map(async (sym): Promise<[string, MarketSnapshotQuote]> => {
      const asset = getAsset(sym);
      const fallback: MarketSnapshotQuote = {
        symbol: sym,
        price: asset?.refPrice ?? 100,
        changePct: asset?.dayChangePct ?? 0,
        source: "ref",
      };
      if (!asset) return [sym, fallback];

      const live =
        asset.kind === "crypto" && asset.binanceSymbol
          ? await fetchCrypto24h(asset.binanceSymbol)
          : await fetchStockSnapshot(asset.yahooSymbol);

      if (live) {
        return [sym, { symbol: sym, price: live.price, changePct: live.changePct, source: "live" }];
      }
      return [sym, fallback];
    })
  );

  const quotes = Object.fromEntries(entries);
  cachedSnapshot = { quotes, fetchedAt: now };

  return NextResponse.json({
    quotes,
    asOf: new Date(now).toISOString(),
  });
}
