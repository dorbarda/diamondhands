import { ensureRequestPlayer, jsonWithSession } from "@/lib/api-session";
import { getGameStore } from "@/lib/store/game-store";
import type { Direction } from "@/lib/types";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const body = (await request.json().catch(() => ({}))) as {
    symbol?: string;
    direction?: Direction;
  };

  if (!body.symbol) {
    return jsonWithSession({ error: "symbol is required" }, player, shouldSetCookie, 400);
  }
  const direction: Direction = body.direction === "down" ? "down" : "up";

  const store = getGameStore();
  try {
    const updated = await store.submitPick(id, player.id, body.symbol, direction);
    if (!updated) {
      return jsonWithSession({ error: "Duel not found or forbidden" }, player, shouldSetCookie, 404);
    }
    const view = await store.getDuelView(id, player.id);
    return jsonWithSession({ duel: view }, player, shouldSetCookie);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid pick";
    return jsonWithSession({ error: message }, player, shouldSetCookie, 400);
  }
}
