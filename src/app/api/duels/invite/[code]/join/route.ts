import { ensureRequestPlayer, jsonWithSession } from "@/lib/api-session";
import { getGameStore } from "@/lib/store/game-store";

export async function POST(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const duel = getGameStore().joinPrivateInvite(code, player.id);
  if (!duel) {
    return jsonWithSession(
      { error: "Challenge not found or already taken" },
      player,
      shouldSetCookie,
      404
    );
  }
  return jsonWithSession({ duelId: duel.id }, player, shouldSetCookie);
}
