import type { PriceSource, TickerAsset } from "@/lib/types";

export const HOT_UNIVERSE: TickerAsset[] = [
  // AI & Chips
  { symbol: "NVDA", name: "NVIDIA", kind: "stock", category: "AI & Chips", yahooSymbol: "NVDA", refPrice: 142.5 },
  { symbol: "AMD", name: "AMD", kind: "stock", category: "AI & Chips", yahooSymbol: "AMD", refPrice: 138.2 },
  { symbol: "AVGO", name: "Broadcom", kind: "stock", category: "AI & Chips", yahooSymbol: "AVGO", refPrice: 224.8 },
  { symbol: "ARM", name: "Arm Holdings", kind: "stock", category: "AI & Chips", yahooSymbol: "ARM", refPrice: 148.4 },
  { symbol: "SMCI", name: "Super Micro", kind: "stock", category: "AI & Chips", yahooSymbol: "SMCI", refPrice: 41.9 },
  { symbol: "PLTR", name: "Palantir", kind: "stock", category: "AI & Chips", yahooSymbol: "PLTR", refPrice: 74.6 },

  // Big Tech
  { symbol: "AAPL", name: "Apple", kind: "stock", category: "Big Tech", yahooSymbol: "AAPL", refPrice: 247.3 },
  { symbol: "MSFT", name: "Microsoft", kind: "stock", category: "Big Tech", yahooSymbol: "MSFT", refPrice: 448.1 },
  { symbol: "META", name: "Meta Platforms", kind: "stock", category: "Big Tech", yahooSymbol: "META", refPrice: 618.5 },
  { symbol: "AMZN", name: "Amazon", kind: "stock", category: "Big Tech", yahooSymbol: "AMZN", refPrice: 226.4 },
  { symbol: "GOOGL", name: "Alphabet", kind: "stock", category: "Big Tech", yahooSymbol: "GOOGL", refPrice: 193.7 },
  { symbol: "NFLX", name: "Netflix", kind: "stock", category: "Big Tech", yahooSymbol: "NFLX", refPrice: 912.0 },
  { symbol: "UBER", name: "Uber", kind: "stock", category: "Big Tech", yahooSymbol: "UBER", refPrice: 68.9 },
  { symbol: "SPOT", name: "Spotify", kind: "stock", category: "Big Tech", yahooSymbol: "SPOT", refPrice: 472.2 },
  { symbol: "CRWD", name: "CrowdStrike", kind: "stock", category: "Big Tech", yahooSymbol: "CRWD", refPrice: 364.5 },

  // High Beta / Viral
  { symbol: "TSLA", name: "Tesla", kind: "stock", category: "High Beta", yahooSymbol: "TSLA", refPrice: 412.8 },
  { symbol: "COIN", name: "Coinbase", kind: "stock", category: "High Beta", yahooSymbol: "COIN", refPrice: 298.4 },
  { symbol: "MSTR", name: "MicroStrategy", kind: "stock", category: "High Beta", yahooSymbol: "MSTR", refPrice: 386.2 },
  { symbol: "HOOD", name: "Robinhood", kind: "stock", category: "High Beta", yahooSymbol: "HOOD", refPrice: 41.3 },
  { symbol: "GME", name: "GameStop", kind: "stock", category: "High Beta", yahooSymbol: "GME", refPrice: 29.4 },
  { symbol: "SOFI", name: "SoFi Tech", kind: "stock", category: "High Beta", yahooSymbol: "SOFI", refPrice: 16.2 },
  { symbol: "RDDT", name: "Reddit", kind: "stock", category: "High Beta", yahooSymbol: "RDDT", refPrice: 168.9 },
  { symbol: "RKLB", name: "Rocket Lab", kind: "stock", category: "High Beta", yahooSymbol: "RKLB", refPrice: 24.7 },

  // ETFs
  { symbol: "SPY", name: "S&P 500 ETF", kind: "stock", category: "ETF", yahooSymbol: "SPY", refPrice: 604.2 },
  { symbol: "QQQ", name: "Nasdaq 100 ETF", kind: "stock", category: "ETF", yahooSymbol: "QQQ", refPrice: 526.8 },

  // Crypto 24/7
  { symbol: "BTC", name: "Bitcoin", kind: "crypto", category: "Crypto", yahooSymbol: "BTC-USD", binanceSymbol: "BTCUSDT", coinbasePair: "BTC-USD", refPrice: 98420 },
  { symbol: "ETH", name: "Ethereum", kind: "crypto", category: "Crypto", yahooSymbol: "ETH-USD", binanceSymbol: "ETHUSDT", coinbasePair: "ETH-USD", refPrice: 3640 },
  { symbol: "SOL", name: "Solana", kind: "crypto", category: "Crypto", yahooSymbol: "SOL-USD", binanceSymbol: "SOLUSDT", coinbasePair: "SOL-USD", refPrice: 218.5 },
  { symbol: "DOGE", name: "Dogecoin", kind: "crypto", category: "Crypto", yahooSymbol: "DOGE-USD", binanceSymbol: "DOGEUSDT", coinbasePair: "DOGE-USD", refPrice: 0.392 },
  { symbol: "XRP", name: "XRP", kind: "crypto", category: "Crypto", yahooSymbol: "XRP-USD", binanceSymbol: "XRPUSDT", coinbasePair: "XRP-USD", refPrice: 2.41 },
  { symbol: "PEPE", name: "Pepe", kind: "crypto", category: "Crypto", yahooSymbol: "PEPE-USD", binanceSymbol: "PEPEUSDT", refPrice: 0.0000214 },
  { symbol: "LINK", name: "Chainlink", kind: "crypto", category: "Crypto", yahooSymbol: "LINK-USD", binanceSymbol: "LINKUSDT", coinbasePair: "LINK-USD", refPrice: 24.8 },
  { symbol: "AVAX", name: "Avalanche", kind: "crypto", category: "Crypto", yahooSymbol: "AVAX-USD", binanceSymbol: "AVAXUSDT", coinbasePair: "AVAX-USD", refPrice: 46.2 },
  { symbol: "SUI", name: "Sui", kind: "crypto", category: "Crypto", yahooSymbol: "SUI-USD", binanceSymbol: "SUIUSDT", coinbasePair: "SUI-USD", refPrice: 4.38 },
  { symbol: "BNB", name: "BNB", kind: "crypto", category: "Crypto", yahooSymbol: "BNB-USD", binanceSymbol: "BNBUSDT", refPrice: 702.5 },
  { symbol: "ADA", name: "Cardano", kind: "crypto", category: "Crypto", yahooSymbol: "ADA-USD", binanceSymbol: "ADAUSDT", coinbasePair: "ADA-USD", refPrice: 1.08 },
  { symbol: "LTC", name: "Litecoin", kind: "crypto", category: "Crypto", yahooSymbol: "LTC-USD", binanceSymbol: "LTCUSDT", coinbasePair: "LTC-USD", refPrice: 118.4 },
  { symbol: "NEAR", name: "NEAR Protocol", kind: "crypto", category: "Crypto", yahooSymbol: "NEAR-USD", binanceSymbol: "NEARUSDT", coinbasePair: "NEAR-USD", refPrice: 6.72 },
  { symbol: "UNI", name: "Uniswap", kind: "crypto", category: "Crypto", yahooSymbol: "UNI-USD", binanceSymbol: "UNIUSDT", coinbasePair: "UNI-USD", refPrice: 16.45 },
  { symbol: "ARB", name: "Arbitrum", kind: "crypto", category: "Crypto", yahooSymbol: "ARB-USD", binanceSymbol: "ARBUSDT", coinbasePair: "ARB-USD", refPrice: 0.98 },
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
