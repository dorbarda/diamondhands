import { NextResponse } from "next/server";
import { ensureRequestPlayer, jsonWithSession } from "@/lib/api-session";
import { checkRateLimit, getRequestIp } from "@/lib/rate-limit";
import { getGameStore } from "@/lib/store/game-store";
import type { MarketMode, Timeframe } from "@/lib/types";

const VALID_TIMEFRAMES = new Set<Timeframe>(["30s", "1m", "1h", "1d"]);
const VALID_MARKETS = new Set<MarketMode>(["auto", "stocks", "crypto", "replay"]);

export async function GET(request: Request) {
  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const { searchParams } = new URL(request.url);
  const queueId = searchParams.get("queueId");
  if (!queueId) {
    return NextResponse.json({ error: "queueId is required" }, { status: 400 });
  }
  const store = getGameStore();
  const result = store.checkQueueTicket(queueId, player.id);
  return jsonWithSession(result, player, shouldSetCookie);
}

export async function POST(request: Request) {
  const rl = checkRateLimit(`mm:${getRequestIp(request)}`, 25, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many duel requests — slow down a moment." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const body = (await request.json().catch(() => ({}))) as {
    timeframe?: Timeframe;
    marketMode?: MarketMode;
  };

  const timeframe: Timeframe =
    body.timeframe && VALID_TIMEFRAMES.has(body.timeframe) ? body.timeframe : "30s";
  const marketMode: MarketMode =
    body.marketMode && VALID_MARKETS.has(body.marketMode) ? body.marketMode : "auto";

  const store = getGameStore();
  const result = store.joinQueue(player.id, timeframe, marketMode);
  return jsonWithSession(result, player, shouldSetCookie);
}
