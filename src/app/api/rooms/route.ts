import { NextResponse } from "next/server";
import { ensureRequestPlayer, jsonWithSession } from "@/lib/api-session";
import { checkRateLimit, getRequestIp } from "@/lib/rate-limit";
import { getGameStore } from "@/lib/store/game-store";

export async function POST(request: Request) {
  const rl = checkRateLimit(`room-create:${getRequestIp(request)}`, 12, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "You're creating parties too quickly — wait a moment." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const body = (await request.json().catch(() => ({}))) as {
    title?: string;
    timeframe?: "30s" | "1m";
    mode?: "public" | "private";
  };
  const tf = body.timeframe === "1m" ? "1m" : "30s";
  const store = getGameStore();

  const room =
    body.mode === "public"
      ? await store.joinOrCreatePublicParty(player.id, tf)
      : store.createRoom(player.id, body.title, tf, {
          visibility: "private",
          maxPlayers: 5,
        });

  if (!room) {
    return jsonWithSession({ error: "Could not start party" }, player, shouldSetCookie, 500);
  }

  return jsonWithSession({ room }, player, shouldSetCookie);
}
