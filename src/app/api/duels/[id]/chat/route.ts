import { NextResponse } from "next/server";
import { ensureRequestPlayer, jsonWithSession } from "@/lib/api-session";
import { checkRateLimit, getRequestIp } from "@/lib/rate-limit";
import { getGameStore } from "@/lib/store/game-store";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(`chat:${getRequestIp(request)}`, 20, 30_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "You're sending messages too fast — wait a few seconds." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const { id } = await context.params;
  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const body = (await request.json().catch(() => ({}))) as { text?: string };

  if (typeof body.text !== "string" || !body.text.trim()) {
    return jsonWithSession({ error: "Message text is required" }, player, shouldSetCookie, 400);
  }

  const result = getGameStore().sendModeratedChatMessage(id, player.id, body.text);
  if (!result.ok) {
    return jsonWithSession({ error: result.error }, player, shouldSetCookie, result.status);
  }

  return jsonWithSession({ message: result.message }, player, shouldSetCookie);
}
