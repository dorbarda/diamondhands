import type { PriceSource, TickerAsset } from "@/lib/types";

export const HOT_UNIVERSE: TickerAsset[] = [
  // AI & Chips
  { symbol: "NVDA", name: "NVIDIA Corp.", kind: "stock", exchange: "NASDAQ", category: "AI & Chips", yahooSymbol: "NVDA", refPrice: 142.5, dayChangePct: 2.84 },
  { symbol: "AMD", name: "AMD, Inc.", kind: "stock", exchange: "NASDAQ", category: "AI & Chips", yahooSymbol: "AMD", refPrice: 138.2, dayChangePct: 1.62 },
  { symbol: "AVGO", name: "Broadcom Inc.", kind: "stock", exchange: "NASDAQ", category: "AI & Chips", yahooSymbol: "AVGO", refPrice: 224.8, dayChangePct: 2.15 },
  { symbol: "ARM", name: "Arm Holdings", kind: "stock", exchange: "NASDAQ", category: "AI & Chips", yahooSymbol: "ARM", refPrice: 148.4, dayChangePct: -0.94 },
  { symbol: "SMCI", name: "Super Micro", kind: "stock", exchange: "NASDAQ", category: "AI & Chips", yahooSymbol: "SMCI", refPrice: 41.9, dayChangePct: -2.41 },
  { symbol: "PLTR", name: "Palantir Tech.", kind: "stock", exchange: "NASDAQ", category: "AI & Chips", yahooSymbol: "PLTR", refPrice: 74.6, dayChangePct: 3.48 },

  // Big Tech
  { symbol: "AAPL", name: "Apple, Inc.", kind: "stock", exchange: "NASDAQ", category: "Big Tech", yahooSymbol: "AAPL", refPrice: 247.3, dayChangePct: 0.78 },
  { symbol: "MSFT", name: "Microsoft Corp.", kind: "stock", exchange: "NASDAQ", category: "Big Tech", yahooSymbol: "MSFT", refPrice: 448.1, dayChangePct: 0.54 },
  { symbol: "META", name: "Meta Platforms", kind: "stock", exchange: "NASDAQ", category: "Big Tech", yahooSymbol: "META", refPrice: 618.5, dayChangePct: 1.38 },
  { symbol: "AMZN", name: "Amazon.com", kind: "stock", exchange: "NASDAQ", category: "Big Tech", yahooSymbol: "AMZN", refPrice: 226.4, dayChangePct: 1.12 },
  { symbol: "GOOGL", name: "Alphabet Inc.", kind: "stock", exchange: "NASDAQ", category: "Big Tech", yahooSymbol: "GOOGL", refPrice: 193.7, dayChangePct: -0.42 },
  { symbol: "NFLX", name: "Netflix, Inc.", kind: "stock", exchange: "NASDAQ", category: "Big Tech", yahooSymbol: "NFLX", refPrice: 912.0, dayChangePct: 0.91 },
  { symbol: "UBER", name: "Uber Tech.", kind: "stock", exchange: "NYSE", category: "Big Tech", yahooSymbol: "UBER", refPrice: 68.9, dayChangePct: -1.16 },
  { symbol: "SPOT", name: "Spotify Tech.", kind: "stock", exchange: "NYSE", category: "Big Tech", yahooSymbol: "SPOT", refPrice: 472.2, dayChangePct: 1.85 },
  { symbol: "CRWD", name: "CrowdStrike", kind: "stock", exchange: "NASDAQ", category: "Big Tech", yahooSymbol: "CRWD", refPrice: 364.5, dayChangePct: 0.67 },

  // High Beta / Viral
  { symbol: "TSLA", name: "Tesla, Inc.", kind: "stock", exchange: "NASDAQ", category: "High Beta", yahooSymbol: "TSLA", refPrice: 412.8, dayChangePct: -1.74 },
  { symbol: "COIN", name: "Coinbase Global", kind: "stock", exchange: "NASDAQ", category: "High Beta", yahooSymbol: "COIN", refPrice: 298.4, dayChangePct: 4.12 },
  { symbol: "MSTR", name: "MicroStrategy", kind: "stock", exchange: "NASDAQ", category: "High Beta", yahooSymbol: "MSTR", refPrice: 386.2, dayChangePct: 5.26 },
  { symbol: "HOOD", name: "Robinhood", kind: "stock", exchange: "NASDAQ", category: "High Beta", yahooSymbol: "HOOD", refPrice: 41.3, dayChangePct: 2.34 },
  { symbol: "GME", name: "GameStop Corp.", kind: "stock", exchange: "NYSE", category: "High Beta", yahooSymbol: "GME", refPrice: 29.4, dayChangePct: -2.85 },
  { symbol: "SOFI", name: "SoFi Tech.", kind: "stock", exchange: "NASDAQ", category: "High Beta", yahooSymbol: "SOFI", refPrice: 16.2, dayChangePct: 1.49 },
  { symbol: "RDDT", name: "Reddit, Inc.", kind: "stock", exchange: "NYSE", category: "High Beta", yahooSymbol: "RDDT", refPrice: 168.9, dayChangePct: 3.18 },
  { symbol: "RKLB", name: "Rocket Lab", kind: "stock", exchange: "NASDAQ", category: "High Beta", yahooSymbol: "RKLB", refPrice: 24.7, dayChangePct: 4.65 },

  // ETFs
  { symbol: "SPY", name: "S&P 500 ETF", kind: "stock", exchange: "NYSE", category: "ETF", yahooSymbol: "SPY", refPrice: 604.2, dayChangePct: 0.44 },
  { symbol: "QQQ", name: "Nasdaq 100 ETF", kind: "stock", exchange: "NASDAQ", category: "ETF", yahooSymbol: "QQQ", refPrice: 526.8, dayChangePct: 0.79 },

  // Crypto 24/7
  { symbol: "BTC", name: "Bitcoin", kind: "crypto", exchange: "CRYPTO", category: "Crypto", yahooSymbol: "BTC-USD", binanceSymbol: "BTCUSDT", coinbasePair: "BTC-USD", refPrice: 98420, dayChangePct: 1.92 },
  { symbol: "ETH", name: "Ethereum", kind: "crypto", exchange: "CRYPTO", category: "Crypto", yahooSymbol: "ETH-USD", binanceSymbol: "ETHUSDT", coinbasePair: "ETH-USD", refPrice: 3640, dayChangePct: -0.68 },
  { symbol: "SOL", name: "Solana", kind: "crypto", exchange: "CRYPTO", category: "Crypto", yahooSymbol: "SOL-USD", binanceSymbol: "SOLUSDT", coinbasePair: "SOL-USD", refPrice: 218.5, dayChangePct: 3.84 },
  { symbol: "DOGE", name: "Dogecoin", kind: "crypto", exchange: "CRYPTO", category: "Crypto", yahooSymbol: "DOGE-USD", binanceSymbol: "DOGEUSDT", coinbasePair: "DOGE-USD", refPrice: 0.392, dayChangePct: 2.55 },
  { symbol: "XRP", name: "XRP", kind: "crypto", exchange: "CRYPTO", category: "Crypto", yahooSymbol: "XRP-USD", binanceSymbol: "XRPUSDT", coinbasePair: "XRP-USD", refPrice: 2.41, dayChangePct: -1.12 },
  { symbol: "PEPE", name: "Pepe", kind: "crypto", exchange: "CRYPTO", category: "Crypto", yahooSymbol: "PEPE-USD", binanceSymbol: "PEPEUSDT", coinbasePair: "PEPE-USD", refPrice: 0.0000214, dayChangePct: 6.42 },
  { symbol: "LINK", name: "Chainlink", kind: "crypto", exchange: "CRYPTO", category: "Crypto", yahooSymbol: "LINK-USD", binanceSymbol: "LINKUSDT", coinbasePair: "LINK-USD", refPrice: 24.8, dayChangePct: 1.45 },
  { symbol: "AVAX", name: "Avalanche", kind: "crypto", exchange: "CRYPTO", category: "Crypto", yahooSymbol: "AVAX-USD", binanceSymbol: "AVAXUSDT", coinbasePair: "AVAX-USD", refPrice: 46.2, dayChangePct: -0.85 },
  { symbol: "SUI", name: "Sui", kind: "crypto", exchange: "CRYPTO", category: "Crypto", yahooSymbol: "SUI-USD", binanceSymbol: "SUIUSDT", coinbasePair: "SUI-USD", refPrice: 4.38, dayChangePct: 4.19 },
  { symbol: "BNB", name: "BNB", kind: "crypto", exchange: "CRYPTO", category: "Crypto", yahooSymbol: "BNB-USD", binanceSymbol: "BNBUSDT", coinbasePair: "BNB-USD", refPrice: 702.5, dayChangePct: 0.62 },
  { symbol: "ADA", name: "Cardano", kind: "crypto", exchange: "CRYPTO", category: "Crypto", yahooSymbol: "ADA-USD", binanceSymbol: "ADAUSDT", coinbasePair: "ADA-USD", refPrice: 1.08, dayChangePct: -1.35 },
  { symbol: "LTC", name: "Litecoin", kind: "crypto", exchange: "CRYPTO", category: "Crypto", yahooSymbol: "LTC-USD", binanceSymbol: "LTCUSDT", coinbasePair: "LTC-USD", refPrice: 118.4, dayChangePct: 0.94 },
  { symbol: "NEAR", name: "NEAR Protocol", kind: "crypto", exchange: "CRYPTO", category: "Crypto", yahooSymbol: "NEAR-USD", binanceSymbol: "NEARUSDT", coinbasePair: "NEAR-USD", refPrice: 6.72, dayChangePct: 2.11 },
  { symbol: "UNI", name: "Uniswap", kind: "crypto", exchange: "CRYPTO", category: "Crypto", yahooSymbol: "UNI-USD", binanceSymbol: "UNIUSDT", coinbasePair: "UNI-USD", refPrice: 16.45, dayChangePct: -0.54 },
  { symbol: "ARB", name: "Arbitrum", kind: "crypto", exchange: "CRYPTO", category: "Crypto", yahooSymbol: "ARB-USD", binanceSymbol: "ARBUSDT", coinbasePair: "ARB-USD", refPrice: 0.98, dayChangePct: 1.78 },
];

export const UNIVERSE_BY_SYMBOL = new Map<string, TickerAsset>(
  HOT_UNIVERSE.map((asset) => [asset.symbol, asset])
);

export function getAsset(symbol: string): TickerAsset | undefined {
  return UNIVERSE_BY_SYMBOL.get(symbol.trim().toUpperCase());
}

export function getUniverseForSource(source: PriceSource): TickerAsset[] {
  if (source === "live_crypto") {
    return HOT_UNIVERSE.filter((a) => a.kind === "crypto");
  }
  return HOT_UNIVERSE.filter((a) => a.kind === "stock");
}

/**
 * Generates a deterministic realistic intraday sparkline series for display cards.
 */
export function getAssetSparkline(symbol: string, dayChangePct: number): number[] {
  let seed = 0;
  for (let i = 0; i < symbol.length; i++) {
    seed = (seed * 37 + symbol.charCodeAt(i)) >>> 0;
  }
  const points = 24;
  const out: number[] = [0];
  let acc = 0;
  for (let i = 1; i < points; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const rand = (seed / 4294967296) - 0.5;
    acc += rand * 0.45;
    const t = i / (points - 1);
    out.push(Number((acc * (1 - t * 0.45) + dayChangePct * t).toFixed(3)));
  }
  out[points - 1] = dayChangePct;
  return out;
}

export function formatAssetPrice(price: number): string {
  if (!Number.isFinite(price)) return "$0.00";
  if (price < 0.001) return `$${price.toFixed(7)}`;
  if (price < 1) return `$${price.toFixed(4)}`;
  if (price < 1000) return `$${price.toFixed(2)}`;
  return `$${price.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * TradingView-style clean numeric price without leading $ (paired with tiny "USD" unit suffix).
 */
export function formatNumericPrice(price: number): string {
  if (!Number.isFinite(price)) return "0.00";
  if (price < 0.001) return price.toFixed(7);
  if (price < 1) return price.toFixed(4);
  if (price < 1000) return price.toFixed(2);
  return price.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
