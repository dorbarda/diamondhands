# Deploying DiamondHands

DiamondHands runs as a single lean Node.js container (`~140 MB`) with shared 1-second price caching, Server-Sent Events (SSE) realtime matchmaking, persistent volume storage, and optional write-through sync to Supabase Postgres.

---

## Option 1: Fly.io (Recommended — ~\$5/mo, Best for Real-Time SSE Scale)

1. Install `flyctl` and sign in (`fly auth login`).
2. Inside the repo root, initialize your app name, mount a 1 GB persistent volume for player Vaults/duels, set secrets, and deploy:

```bash
fly apps create diamondhands-app   # pick any unique app name & update `app` in fly.toml
fly volumes create dh_data --size 1 --region fra
fly secrets set SESSION_SECRET="$(openssl rand -hex 32)"
fly secrets set NEXT_PUBLIC_SITE_URL="https://diamondhands-app.fly.dev"
fly deploy
```

3. Verify live health:
```bash
curl https://diamondhands-app.fly.dev/api/health
```

---

## Option 2: Railway (1-Click GitHub Deploy — ~\$5/mo)

1. Go to [railway.com](https://railway.com) → **New Project → Deploy from GitHub Repo** → pick `dorbarda/diamondhands`.
2. Railway automatically detects `Dockerfile` + `railway.json` and monitors `/api/health`.
3. Add a **Volume** mounted at `/data` (keeps player scores, flags, and Daily Streaks across deploys).
4. Set environment variables:
   - `SESSION_SECRET` = random 32-char hex string
   - `NEXT_PUBLIC_SITE_URL` = your Railway/custom HTTPS domain
   - `DATA_DIR` = `/data`

---

## Option 3: Vercel + Supabase

1. Run `supabase/migrations/20261216000000_initial_schema.sql` in your Supabase SQL Editor.
2. Import `dorbarda/diamondhands` on Vercel and set:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SESSION_SECRET`
   - `NEXT_PUBLIC_SITE_URL`

---

## Optional Market Data Upgrades
- **Refresh Real 1-Minute Replay Tapes:** Run `npm run refresh-tapes` to pull fresh volatile intraday 1-minute US equity candles via Yahoo Finance.
- **Sub-Second Live US Equities (Commercial Scale):** Set `FINNHUB_API_KEY` (or swap in Polygon/Alpaca inside `src/lib/prices.ts`) — one server-side cache feeds thousands of concurrent players.
