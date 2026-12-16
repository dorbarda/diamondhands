import { ensureRequestPlayer, jsonWithSession } from "@/lib/api-session";
import { getDuelSymbolPrice } from "@/lib/prices";
import { computeDirectionalReturnPct, TIMEFRAME_CONFIG } from "@/lib/scoring";
import { getGameStore } from "@/lib/store/game-store";
import type { Direction, MarketMode } from "@/lib/types";

export async function GET() {
  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const store = getGameStore();
  const duels = await store.getPlayerAsyncDuels(player.id);

  // Attach live unrealized returns for active 1h/1d duels
  const enriched = await Promise.all(
    duels.map(async (duel) => {
      if (duel.status !== "live" || !duel.myPick.symbol || !duel.opponentPick.symbol) {
        return duel;
      }
      const raw = await store.getDuelRecord(duel.id);
      if (!raw) return duel;
      const meta = TIMEFRAME_CONFIG[duel.timeframe];
      const [myNow, oppNow] = await Promise.all([
        getDuelSymbolPrice({
          symbol: duel.myPick.symbol,
          priceSource: duel.priceSource,
          replayTapeId: raw.replayTapeId,
          replaySeed: raw.replaySeed,
          startedAt: raw.startedAt,
          durationMs: meta.durationMs,
        }),
        getDuelSymbolPrice({
          symbol: duel.opponentPick.symbol,
          priceSource: duel.priceSource,
          replayTapeId: raw.replayTapeId,
          replaySeed: raw.replaySeed,
          startedAt: raw.startedAt,
          durationMs: meta.durationMs,
        }),
      ]);
      return {
        ...duel,
        myPick: {
          ...duel.myPick,
          returnPct: computeDirectionalReturnPct(
            duel.myPick.entryPrice ?? myNow,
            myNow,
            duel.myPick.direction ?? "up"
          ),
        },
        opponentPick: {
          ...duel.opponentPick,
          returnPct: computeDirectionalReturnPct(
            duel.opponentPick.entryPrice ?? oppNow,
            oppNow,
            duel.opponentPick.direction ?? "up"
          ),
        },
      };
    })
  );

  return jsonWithSession({ duels: enriched }, player, shouldSetCookie);
}

export async function POST(request: Request) {
  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const body = (await request.json().catch(() => ({}))) as {
    timeframe?: "1h" | "1d";
    marketMode?: MarketMode;
    symbol?: string;
    direction?: Direction;
  };

  if (!body.symbol) {
    return jsonWithSession({ error: "symbol is required" }, player, shouldSetCookie, 400);
  }

  const timeframe = body.timeframe === "1d" ? "1d" : "1h";
  const marketMode: MarketMode =
    body.marketMode === "stocks" || body.marketMode === "crypto" || body.marketMode === "replay"
      ? body.marketMode
      : "auto";
  const direction: Direction = body.direction === "down" ? "down" : "up";

  const store = getGameStore();
  const duel = await store.createAsyncDuel({
    playerId: player.id,
    timeframe,
    marketMode,
    symbol: body.symbol,
    direction,
  });

  const view = await store.getDuelView(duel.id, player.id);
  return jsonWithSession({ duelId: duel.id, duel: view }, player, shouldSetCookie);
}
