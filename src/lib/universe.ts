import type { PriceSource, TickerAsset } from "@/lib/types";

export const HOT_UNIVERSE: TickerAsset[] = [
  // AI & Chips
  { symbol: "NVDA", name: "NVIDIA Corp.", kind: "stock", exchange: "NASDAQ", category: "AI & Chips", yahooSymbol: "NVDA", refPrice: 142.5, dayChangePct: 2.84 },
  { symbol: "AMD", name: "AMD, Inc.", kind: "stock", exchange: "NASDAQ", category: "AI & Chips", yahooSymbol: "AMD", refPrice: 138.2, dayChangePct: 1.62 },
  { symbol: "AVGO", name: "Broadcom Inc.", kind: "stock", exchange: "NASDAQ", category: "AI & Chips", yahooSymbol: "AVGO", refPrice: 224.8, dayChangePct: 2.15 },
  { symbol: "ARM", name: "Arm Holdings", kind: "stock", exchange: "NASDAQ", category: "AI & Chips", yahooSymbol: "ARM", refPrice: 148.4, dayChangePct: -0.94 },
  { symbol: "SMCI", name: "Super Micro", kind: "stock", exchange: "NASDAQ", category: "AI & Chips", yahooSymbol: "SMCI", refPrice: 41.9, dayChangePct: -2.41 },
  { symbol: "PLTR", name: "Palantir Tech.", kind: "stock", exchange: "NASDAQ", category: "AI & Chips", yahooSymbol: "PLTR", refPrice: 74.6, dayChangePct: 3.48 },
  { symbol: "TSM", name: "TSMC", kind: "stock", exchange: "NYSE", category: "AI & Chips", yahooSymbol: "TSM", refPrice: 204.6, dayChangePct: 1.94 },
  { symbol: "ASML", name: "ASML Holding", kind: "stock", exchange: "NASDAQ", category: "AI & Chips", yahooSymbol: "ASML", refPrice: 732.4, dayChangePct: 1.28 },
  { symbol: "MU", name: "Micron Tech.", kind: "stock", exchange: "NASDAQ", category: "AI & Chips", yahooSymbol: "MU", refPrice: 108.5, dayChangePct: 2.64 },
  { symbol: "INTC", name: "Intel Corp.", kind: "stock", exchange: "NASDAQ", category: "AI & Chips", yahooSymbol: "INTC", refPrice: 24.8, dayChangePct: -1.42 },
  { symbol: "QCOM", name: "Qualcomm Inc.", kind: "stock", exchange: "NASDAQ", category: "AI & Chips", yahooSymbol: "QCOM", refPrice: 168.3, dayChangePct: 0.85 },

  // Big Tech & Cloud
  { symbol: "AAPL", name: "Apple, Inc.", kind: "stock", exchange: "NASDAQ", category: "Big Tech", yahooSymbol: "AAPL", refPrice: 247.3, dayChangePct: 0.78 },
  { symbol: "MSFT", name: "Microsoft Corp.", kind: "stock", exchange: "NASDAQ", category: "Big Tech", yahooSymbol: "MSFT", refPrice: 448.1, dayChangePct: 0.54 },
  { symbol: "META", name: "Meta Platforms", kind: "stock", exchange: "NASDAQ", category: "Big Tech", yahooSymbol: "META", refPrice: 618.5, dayChangePct: 1.38 },
  { symbol: "AMZN", name: "Amazon.com", kind: "stock", exchange: "NASDAQ", category: "Big Tech", yahooSymbol: "AMZN", refPrice: 226.4, dayChangePct: 1.12 },
  { symbol: "GOOGL", name: "Alphabet Inc.", kind: "stock", exchange: "NASDAQ", category: "Big Tech", yahooSymbol: "GOOGL", refPrice: 193.7, dayChangePct: -0.42 },
  { symbol: "NFLX", name: "Netflix, Inc.", kind: "stock", exchange: "NASDAQ", category: "Big Tech", yahooSymbol: "NFLX", refPrice: 912.0, dayChangePct: 0.91 },
  { symbol: "UBER", name: "Uber Tech.", kind: "stock", exchange: "NYSE", category: "Big Tech", yahooSymbol: "UBER", refPrice: 68.9, dayChangePct: -1.16 },
  { symbol: "SPOT", name: "Spotify Tech.", kind: "stock", exchange: "NYSE", category: "Big Tech", yahooSymbol: "SPOT", refPrice: 472.2, dayChangePct: 1.85 },
  { symbol: "CRWD", name: "CrowdStrike", kind: "stock", exchange: "NASDAQ", category: "Big Tech", yahooSymbol: "CRWD", refPrice: 364.5, dayChangePct: 0.67 },
  { symbol: "ORCL", name: "Oracle Corp.", kind: "stock", exchange: "NYSE", category: "Big Tech", yahooSymbol: "ORCL", refPrice: 186.4, dayChangePct: 1.52 },
  { symbol: "CRM", name: "Salesforce", kind: "stock", exchange: "NYSE", category: "Big Tech", yahooSymbol: "CRM", refPrice: 342.1, dayChangePct: 0.88 },
  { symbol: "SNOW", name: "Snowflake Inc.", kind: "stock", exchange: "NYSE", category: "Big Tech", yahooSymbol: "SNOW", refPrice: 171.8, dayChangePct: -1.35 },
  { symbol: "PANW", name: "Palo Alto Net.", kind: "stock", exchange: "NASDAQ", category: "Big Tech", yahooSymbol: "PANW", refPrice: 389.2, dayChangePct: 1.14 },
  { symbol: "NET", name: "Cloudflare", kind: "stock", exchange: "NYSE", category: "Big Tech", yahooSymbol: "NET", refPrice: 114.6, dayChangePct: 2.38 },

  // High Beta / Viral
  { symbol: "TSLA", name: "Tesla, Inc.", kind: "stock", exchange: "NASDAQ", category: "High Beta", yahooSymbol: "TSLA", refPrice: 412.8, dayChangePct: -1.74 },
  { symbol: "COIN", name: "Coinbase Global", kind: "stock", exchange: "NASDAQ", category: "High Beta", yahooSymbol: "COIN", refPrice: 298.4, dayChangePct: 4.12 },
  { symbol: "MSTR", name: "MicroStrategy", kind: "stock", exchange: "NASDAQ", category: "High Beta", yahooSymbol: "MSTR", refPrice: 386.2, dayChangePct: 5.26 },
  { symbol: "HOOD", name: "Robinhood", kind: "stock", exchange: "NASDAQ", category: "High Beta", yahooSymbol: "HOOD", refPrice: 41.3, dayChangePct: 2.34 },
  { symbol: "GME", name: "GameStop Corp.", kind: "stock", exchange: "NYSE", category: "High Beta", yahooSymbol: "GME", refPrice: 29.4, dayChangePct: -2.85 },
  { symbol: "SOFI", name: "SoFi Tech.", kind: "stock", exchange: "NASDAQ", category: "High Beta", yahooSymbol: "SOFI", refPrice: 16.2, dayChangePct: 1.49 },
  { symbol: "RDDT", name: "Reddit, Inc.", kind: "stock", exchange: "NYSE", category: "High Beta", yahooSymbol: "RDDT", refPrice: 168.9, dayChangePct: 3.18 },
  { symbol: "RKLB", name: "Rocket Lab", kind: "stock", exchange: "NASDAQ", category: "High Beta", yahooSymbol: "RKLB", refPrice: 24.7, dayChangePct: 4.65 },
  { symbol: "IONQ", name: "IonQ, Inc.", kind: "stock", exchange: "NYSE", category: "High Beta", yahooSymbol: "IONQ", refPrice: 34.9, dayChangePct: 6.12 },
  { symbol: "ASTS", name: "AST SpaceMobile", kind: "stock", exchange: "NASDAQ", category: "High Beta", yahooSymbol: "ASTS", refPrice: 26.4, dayChangePct: 3.85 },
  { symbol: "HIMS", name: "Hims & Hers", kind: "stock", exchange: "NYSE", category: "High Beta", yahooSymbol: "HIMS", refPrice: 31.2, dayChangePct: 2.91 },
  { symbol: "CVNA", name: "Carvana Co.", kind: "stock", exchange: "NYSE", category: "High Beta", yahooSymbol: "CVNA", refPrice: 248.6, dayChangePct: -2.14 },
  { symbol: "RIVN", name: "Rivian Auto.", kind: "stock", exchange: "NASDAQ", category: "High Beta", yahooSymbol: "RIVN", refPrice: 14.3, dayChangePct: -1.62 },
  { symbol: "BABA", name: "Alibaba Group", kind: "stock", exchange: "NYSE", category: "High Beta", yahooSymbol: "BABA", refPrice: 92.4, dayChangePct: 1.88 },

  // Finance & Consumer
  { symbol: "JPM", name: "JPMorgan Chase", kind: "stock", exchange: "NYSE", category: "Finance & Consumer", yahooSymbol: "JPM", refPrice: 246.5, dayChangePct: 0.72 },
  { symbol: "GS", name: "Goldman Sachs", kind: "stock", exchange: "NYSE", category: "Finance & Consumer", yahooSymbol: "GS", refPrice: 594.2, dayChangePct: 1.05 },
  { symbol: "V", name: "Visa Inc.", kind: "stock", exchange: "NYSE", category: "Finance & Consumer", yahooSymbol: "V", refPrice: 314.8, dayChangePct: 0.48 },
  { symbol: "MA", name: "Mastercard", kind: "stock", exchange: "NYSE", category: "Finance & Consumer", yahooSymbol: "MA", refPrice: 528.4, dayChangePct: 0.61 },
  { symbol: "PYPL", name: "PayPal Holdings", kind: "stock", exchange: "NASDAQ", category: "Finance & Consumer", yahooSymbol: "PYPL", refPrice: 88.6, dayChangePct: 1.34 },
  { symbol: "COST", name: "Costco Wholesale", kind: "stock", exchange: "NASDAQ", category: "Finance & Consumer", yahooSymbol: "COST", refPrice: 974.2, dayChangePct: 0.82 },
  { symbol: "WMT", name: "Walmart Inc.", kind: "stock", exchange: "NYSE", category: "Finance & Consumer", yahooSymbol: "WMT", refPrice: 94.1, dayChangePct: 0.64 },
  { symbol: "NKE", name: "NIKE, Inc.", kind: "stock", exchange: "NYSE", category: "Finance & Consumer", yahooSymbol: "NKE", refPrice: 78.4, dayChangePct: -1.28 },
  { symbol: "DIS", name: "Walt Disney", kind: "stock", exchange: "NYSE", category: "Finance & Consumer", yahooSymbol: "DIS", refPrice: 114.9, dayChangePct: 0.95 },
  { symbol: "ABNB", name: "Airbnb, Inc.", kind: "stock", exchange: "NASDAQ", category: "Finance & Consumer", yahooSymbol: "ABNB", refPrice: 136.7, dayChangePct: -0.74 },
  { symbol: "SHOP", name: "Shopify Inc.", kind: "stock", exchange: "NYSE", category: "Finance & Consumer", yahooSymbol: "SHOP", refPrice: 112.8, dayChangePct: 2.46 },

  // Health & Energy
  { symbol: "LLY", name: "Eli Lilly & Co.", kind: "stock", exchange: "NYSE", category: "Health & Energy", yahooSymbol: "LLY", refPrice: 814.5, dayChangePct: 1.92 },
  { symbol: "NVO", name: "Novo Nordisk", kind: "stock", exchange: "NYSE", category: "Health & Energy", yahooSymbol: "NVO", refPrice: 109.2, dayChangePct: -0.88 },
  { symbol: "UNH", name: "UnitedHealth", kind: "stock", exchange: "NYSE", category: "Health & Energy", yahooSymbol: "UNH", refPrice: 548.3, dayChangePct: 0.41 },
  { symbol: "XOM", name: "Exxon Mobil", kind: "stock", exchange: "NYSE", category: "Health & Energy", yahooSymbol: "XOM", refPrice: 116.4, dayChangePct: -0.63 },
  { symbol: "LMT", name: "Lockheed Martin", kind: "stock", exchange: "NYSE", category: "Health & Energy", yahooSymbol: "LMT", refPrice: 518.7, dayChangePct: 0.77 },
  { symbol: "BA", name: "Boeing Co.", kind: "stock", exchange: "NYSE", category: "Health & Energy", yahooSymbol: "BA", refPrice: 162.8, dayChangePct: -1.95 },

  // ETFs
  { symbol: "SPY", name: "S&P 500 ETF", kind: "stock", exchange: "NYSE", category: "ETF", yahooSymbol: "SPY", refPrice: 604.2, dayChangePct: 0.44 },
  { symbol: "QQQ", name: "Nasdaq 100 ETF", kind: "stock", exchange: "NASDAQ", category: "ETF", yahooSymbol: "QQQ", refPrice: 526.8, dayChangePct: 0.79 },
  { symbol: "IWM", name: "Russell 2000 ETF", kind: "stock", exchange: "NYSE", category: "ETF", yahooSymbol: "IWM", refPrice: 236.4, dayChangePct: 0.62 },
  { symbol: "GLD", name: "SPDR Gold Trust", kind: "stock", exchange: "NYSE", category: "ETF", yahooSymbol: "GLD", refPrice: 244.8, dayChangePct: 0.91 },
  { symbol: "IBIT", name: "iShares Bitcoin", kind: "stock", exchange: "NASDAQ", category: "ETF", yahooSymbol: "IBIT", refPrice: 56.4, dayChangePct: 2.18 },
  { symbol: "TQQQ", name: "3x Nasdaq Bull", kind: "stock", exchange: "NASDAQ", category: "ETF", yahooSymbol: "TQQQ", refPrice: 84.9, dayChangePct: 2.34 },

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
  { symbol: "SHIB", name: "Shiba Inu", kind: "crypto", exchange: "CRYPTO", category: "Crypto", yahooSymbol: "SHIB-USD", binanceSymbol: "SHIBUSDT", coinbasePair: "SHIB-USD", refPrice: 0.0000278, dayChangePct: 3.12 },
  { symbol: "WIF", name: "dogwifhat", kind: "crypto", exchange: "CRYPTO", category: "Crypto", yahooSymbol: "WIF-USD", binanceSymbol: "WIFUSDT", coinbasePair: "WIF-USD", refPrice: 2.94, dayChangePct: 5.45 },
  { symbol: "BONK", name: "Bonk", kind: "crypto", exchange: "CRYPTO", category: "Crypto", yahooSymbol: "BONK-USD", binanceSymbol: "BONKUSDT", coinbasePair: "BONK-USD", refPrice: 0.0000385, dayChangePct: 4.82 },
  { symbol: "TON", name: "Toncoin", kind: "crypto", exchange: "CRYPTO", category: "Crypto", yahooSymbol: "TON-USD", binanceSymbol: "TONUSDT", coinbasePair: "TON-USD", refPrice: 6.18, dayChangePct: 1.24 },
  { symbol: "APT", name: "Aptos", kind: "crypto", exchange: "CRYPTO", category: "Crypto", yahooSymbol: "APT-USD", binanceSymbol: "APTUSDT", coinbasePair: "APT-USD", refPrice: 13.4, dayChangePct: 2.08 },
  { symbol: "OP", name: "Optimism", kind: "crypto", exchange: "CRYPTO", category: "Crypto", yahooSymbol: "OP-USD", binanceSymbol: "OPUSDT", coinbasePair: "OP-USD", refPrice: 2.34, dayChangePct: -0.92 },
  { symbol: "AAVE", name: "Aave", kind: "crypto", exchange: "CRYPTO", category: "Crypto", yahooSymbol: "AAVE-USD", binanceSymbol: "AAVEUSDT", coinbasePair: "AAVE-USD", refPrice: 312.6, dayChangePct: 4.74 },
  { symbol: "INJ", name: "Injective", kind: "crypto", exchange: "CRYPTO", category: "Crypto", yahooSymbol: "INJ-USD", binanceSymbol: "INJUSDT", coinbasePair: "INJ-USD", refPrice: 28.9, dayChangePct: 1.65 },
  { symbol: "TAO", name: "Bittensor", kind: "crypto", exchange: "CRYPTO", category: "Crypto", yahooSymbol: "TAO-USD", binanceSymbol: "TAOUSDT", coinbasePair: "TAO-USD", refPrice: 562.0, dayChangePct: 5.18 },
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
