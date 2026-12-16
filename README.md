# DiamondHands — Pick a stock. Hold your nerve.

A viral, global, zero-friction 1v1 stock & crypto picking duel game. One tap matches you with a random rival anywhere in the world — pick a ticker, call **UP ▲** or **DOWN ▼**, and watch your moves race head-to-head on a live dual-sparkline chart.

## Highlights
- **Zero Sign-Up Instant Play:** One tap matches you with a random player worldwide (with an automatic Ghost/Bot fallback so matchmaking never stalls).
- **4 Timeframes:** `30s` & `1m` live Blitz duels (`±1 pt`), plus `1h` (`±2 pts`) and `1d` (`±3 pts`) background async contests.
- **Blind Pick & Long/Short:** Choose from the Hot 40 stocks & crypto, call **UP ▲** or **DOWN ▼**, survive the 2-second reveal, and race head-to-head live.
- **Hybrid 24/7 Market Engine:**
  - **Crypto 24/7:** Real-time Binance / Coinbase public feeds with shared server-side 1s caching.
  - **Live US Stocks:** Server-cached Yahoo Finance (plus optional `FINNHUB_API_KEY` hook) during NYSE/NASDAQ trading hours.
  - **Market Replay Tape:** Anonymized real historical 1-minute US stock sessions when markets are closed — date hidden until the Final Bell.
- **Viral Progression:** **World Vault** (collect country flags by beating rivals around the world), 12 unlockable achievements, Global Leaderboard, private `/d/[code]` 1v1 friend challenge links, and 1-tap text + PNG match cards.

## Local Development

```bash
npm install
npm run dev
```

DiamondHands runs out-of-the-box with zero configuration using its built-in server-authoritative store + Server-Sent Events (SSE) realtime push.

To connect Supabase Postgres + Realtime, copy `.env.example` to `.env.local`, apply `supabase/migrations/20261216000000_initial_schema.sql`, and fill in your Supabase keys.

## Quality Checks

```bash
npm test
npm run lint
npm run build
```
