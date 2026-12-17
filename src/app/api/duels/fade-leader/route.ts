import { NextResponse } from "next/server";
import { ensureRequestPlayer, jsonWithSession } from "@/lib/api-session";
import { checkRateLimit, getRequestIp } from "@/lib/rate-limit";
import { getGameStore } from "@/lib/store/game-store";

export async function POST(request: Request) {
  const rl = checkRateLimit(`fade:${getRequestIp(request)}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many challenges — wait a few seconds." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const duel = getGameStore().createFadeLeaderDuel(player.id);
  return jsonWithSession({ duelId: duel.id }, player, shouldSetCookie);
}
