import { ensureRequestPlayer, jsonWithSession } from "@/lib/api-session";
import { getGameStore } from "@/lib/store/game-store";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const rematch = getGameStore().createRematch(id, player.id);
  if (!rematch) {
    return jsonWithSession({ error: "Unable to create rematch" }, player, shouldSetCookie, 400);
  }
  return jsonWithSession({ duelId: rematch.id }, player, shouldSetCookie);
}
