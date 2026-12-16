import { ensureRequestPlayer, jsonWithSession } from "@/lib/api-session";
import { getGameStore } from "@/lib/store/game-store";
import type { Direction } from "@/lib/types";

export async function GET() {
  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const daily = await getGameStore().getDailyDuel(player.id);
  return jsonWithSession({ daily }, player, shouldSetCookie);
}

export async function POST(request: Request) {
  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const body = (await request.json().catch(() => ({}))) as {
    symbol?: string;
    direction?: Direction;
  };
  if (!body.symbol) {
    return jsonWithSession({ error: "symbol is required" }, player, shouldSetCookie, 400);
  }
  const direction: Direction = body.direction === "down" ? "down" : "up";

  try {
    const store = getGameStore();
    const daily = await store.submitDailyPick(player.id, body.symbol, direction);
    const updatedPlayer = store.getPlayer(player.id) ?? player;
    return jsonWithSession({ daily, player: updatedPlayer }, updatedPlayer, shouldSetCookie);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Invalid ticker";
    return jsonWithSession({ error: msg }, player, shouldSetCookie, 400);
  }
}
