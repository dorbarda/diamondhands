import { ensureRequestPlayer, jsonWithSession } from "@/lib/api-session";
import { getGameStore } from "@/lib/store/game-store";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const store = getGameStore();
  const settled = await store.settleDuel(id);
  if (!settled) {
    return jsonWithSession({ error: "Duel not found" }, player, shouldSetCookie, 404);
  }
  const view = await store.getDuelView(id, player.id);
  const updatedPlayer = store.getPlayer(player.id) ?? player;
  return jsonWithSession({ duel: view, player: updatedPlayer }, updatedPlayer, shouldSetCookie);
}
