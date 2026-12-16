import { ensureRequestPlayer, jsonWithSession } from "@/lib/api-session";
import { getUsMarketStatus } from "@/lib/market-hours";
import { getGameStore } from "@/lib/store/game-store";

export async function GET() {
  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const store = getGameStore();
  const asyncDuels = await store.getPlayerAsyncDuels(player.id);
  const activeAsyncCount = asyncDuels.filter((d) => d.status === "live").length;

  return jsonWithSession(
    {
      player,
      onlineCount: store.getOnlineCount(),
      marketStatus: getUsMarketStatus(),
      activeAsyncCount,
    },
    player,
    shouldSetCookie
  );
}

export async function PATCH(request: Request) {
  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const body = (await request.json().catch(() => ({}))) as {
    handle?: string;
    countryCode?: string;
  };
  const store = getGameStore();
  const updated = store.updatePlayerProfile(player.id, {
    handle: body.handle,
    countryCode: body.countryCode,
  });

  return jsonWithSession(
    { player: updated ?? player },
    player,
    shouldSetCookie
  );
}
