import { NextResponse } from "next/server";
import { ensureRequestPlayer, jsonWithSession } from "@/lib/api-session";
import { checkRateLimit, getRequestIp } from "@/lib/rate-limit";
import { getGameStore } from "@/lib/store/game-store";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(`react:${getRequestIp(request)}`, 40, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Slow down reactions." }, { status: 429 });
  }
  const { id } = await context.params;
  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const body = (await request.json().catch(() => ({}))) as { emoji?: string };
  if (!body.emoji) {
    return jsonWithSession({ error: "emoji is required" }, player, shouldSetCookie, 400);
  }
  const reaction = getGameStore().emitReaction(id, player.id, body.emoji);
  if (!reaction) {
    return jsonWithSession({ error: "Invalid reaction" }, player, shouldSetCookie, 400);
  }
  return jsonWithSession({ reaction }, player, shouldSetCookie);
}
