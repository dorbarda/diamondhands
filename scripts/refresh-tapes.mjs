#!/usr/bin/env node
/**
 * Refreshes real historical 1-minute US equity intraday candles via yahoo-finance2
 * and prints/saves fresh high-volatility 1-minute sessions to src/data/replay-tapes.json.
 *
 * Usage: npm run refresh-tapes
 */
import fs from "node:fs";
import path from "node:path";
import YahooFinance from "yahoo-finance2";

const SYMBOLS = ["NVDA", "TSLA", "AAPL", "AMD", "PLTR", "COIN", "META", "MSTR", "GME", "SPY", "QQQ"];

async function main() {
  const yf = new YahooFinance({ suppressNotices: ["yahooSurvey", "ripHistorical"] });
  const now = new Date();
  const period1 = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000);
  const barsByMinute = new Map();

  for (const sym of SYMBOLS) {
    try {
      const chart = await yf.chart(sym, { period1, interval: "1m" });
      for (const q of chart.quotes || []) {
        if (!q.date || !q.open || !q.high || !q.low || !q.close) continue;
        const minuteKey = new Date(q.date).toISOString().slice(0, 16);
        if (!barsByMinute.has(minuteKey)) barsByMinute.set(minuteKey, {});
        barsByMinute.get(minuteKey)[sym] = {
          open: Number(q.open.toFixed(4)),
          high: Number(q.high.toFixed(4)),
          low: Number(q.low.toFixed(4)),
          close: Number(q.close.toFixed(4)),
        };
      }
    } catch (err) {
      console.warn(`Skipped ${sym}:`, err instanceof Error ? err.message : err);
    }
  }

  // Pick top 5 most volatile minutes where at least 6 symbols traded simultaneously
  const ranked = Array.from(barsByMinute.entries())
    .filter(([, map]) => Object.keys(map).length >= 6)
    .map(([minuteKey, symbolOverrides]) => {
      const ranges = Object.values(symbolOverrides).map(
        (b) => (b.high - b.low) / Math.max(0.01, b.open)
      );
      const avgVol = ranges.reduce((a, b) => a + b, 0) / ranges.length;
      return { minuteKey, avgVol, symbolOverrides };
    })
    .sort((a, b) => b.avgVol - a.avgVol)
    .slice(0, 5);

  if (ranked.length === 0) {
    console.log("No fresh intraday 1m bars returned (market may be closed or offline). Keeping bundled tapes.");
    return;
  }

  const sessions = ranked.map((r, idx) => ({
    id: `tape-live-${idx + 1}-${r.minuteKey.replace(/[^0-9]/g, "")}`,
    label: `${r.minuteKey.replace("T", " · ")} UTC · Real Intraday 1m Tape`,
    regimeBias: 0,
    volMultiplier: 1.25,
    symbolOverrides: r.symbolOverrides,
  }));

  const outDir = path.join(process.cwd(), "src", "data");
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, "replay-tapes.json");
  fs.writeFileSync(outFile, JSON.stringify(sessions, null, 2), "utf8");
  console.log(`Saved ${sessions.length} real historical 1-minute tape sessions to ${outFile}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
