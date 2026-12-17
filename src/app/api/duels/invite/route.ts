import { NextResponse } from "next/server";
import { ensureRequestPlayer, jsonWithSession } from "@/lib/api-session";
import { checkRateLimit, getRequestIp } from "@/lib/rate-limit";
import { getGameStore } from "@/lib/store/game-store";
import type { MarketMode, Timeframe } from "@/lib/types";

export async function GET(request: Request) {
  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  if (!code) {
    return NextResponse.json({ error: "code is required" }, { status: 400 });
  }
  const store = getGameStore();
  const duel = store.getDuelByInviteCode(code);
  if (!duel) {
    return jsonWithSession({ error: "Invite not found" }, player, shouldSetCookie, 404);
  }
  const view = await store.getDuelView(duel.id, player.id);
  if (!view || view.status === "cancelled") {
    return jsonWithSession(
      { error: "This challenge link has expired or was cancelled." },
      player,
      shouldSetCookie,
      410
    );
  }
  return jsonWithSession({ duel: view }, player, shouldSetCookie);
}

export async function POST(request: Request) {
  const rl = checkRateLimit(`invite:${getRequestIp(request)}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many invite links created — try again shortly." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const body = (await request.json().catch(() => ({}))) as {
    timeframe?: Timeframe;
    marketMode?: MarketMode;
  };
  const timeframe: Timeframe =
    body.timeframe === "1m" || body.timeframe === "1h" || body.timeframe === "1d"
      ? body.timeframe
      : "30s";
  const marketMode: MarketMode =
    body.marketMode === "stocks" || body.marketMode === "crypto" || body.marketMode === "replay"
      ? body.marketMode
      : "auto";

  const duel = getGameStore().createPrivateInvite(player.id, timeframe, marketMode);
  return jsonWithSession(
    { duelId: duel.id, inviteCode: duel.inviteCode },
    player,
    shouldSetCookie
  );
}
