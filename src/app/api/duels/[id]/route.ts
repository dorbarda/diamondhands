import { ensureRequestPlayer, jsonWithSession } from "@/lib/api-session";
import { getGameStore } from "@/lib/store/game-store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const view = await getGameStore().getDuelView(id, player.id);
  if (!view) {
    return jsonWithSession({ error: "Duel not found" }, player, shouldSetCookie, 404);
  }
  return jsonWithSession({ duel: view }, player, shouldSetCookie);
}
