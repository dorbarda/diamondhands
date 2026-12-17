import { NextResponse } from "next/server";
import { ensureRequestPlayer, jsonWithSession } from "@/lib/api-session";
import { checkRateLimit, getRequestIp } from "@/lib/rate-limit";
import { getGameStore } from "@/lib/store/game-store";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(`report:${getRequestIp(request)}`, 6, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many reports — please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const { id } = await context.params;
  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const store = getGameStore();
  const duel = await store.getDuelRecord(id);
  if (!duel) {
    return jsonWithSession({ error: "Duel not found" }, player, shouldSetCookie, 404);
  }

  const targetId =
    duel.player1Id === player.id
      ? duel.player2Id
      : duel.player2Id === player.id
        ? duel.player1Id
        : null;

  if (!targetId) {
    return jsonWithSession({ error: "No rival to report" }, player, shouldSetCookie, 400);
  }

  const res = store.reportPlayer(player.id, targetId);
  return jsonWithSession(res, player, shouldSetCookie);
}
