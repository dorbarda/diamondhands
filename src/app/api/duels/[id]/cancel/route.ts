import { ensureRequestPlayer, jsonWithSession } from "@/lib/api-session";
import { getGameStore } from "@/lib/store/game-store";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const { id } = await context.params;
  const store = getGameStore();
  const cancelled = store.cancelPrivateInvite(id, player.id);

  if (!cancelled) {
    return jsonWithSession(
      { error: "Unable to cancel invite." },
      player,
      shouldSetCookie,
      404
    );
  }

  return jsonWithSession({ status: cancelled.status }, player, shouldSetCookie);
}
