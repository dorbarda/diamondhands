import { NextResponse } from "next/server";
import { ensureRequestPlayer, jsonWithSession } from "@/lib/api-session";
import { getGameStore } from "@/lib/store/game-store";

export async function POST(request: Request) {
  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const body = (await request.json().catch(() => ({}))) as { queueId?: string };
  if (!body.queueId) {
    return NextResponse.json({ error: "queueId is required" }, { status: 400 });
  }

  const store = getGameStore();
  const matched = store.fallbackToGhostOrBot(body.queueId, player.id);
  if (!matched) {
    return jsonWithSession({ matched: false, duelId: null }, player, shouldSetCookie, 409);
  }
  return jsonWithSession({ matched: true, duelId: matched.duelId }, player, shouldSetCookie);
}
