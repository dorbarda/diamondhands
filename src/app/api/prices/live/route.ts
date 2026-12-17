import { NextResponse } from "next/server";
import { ensureRequestPlayer } from "@/lib/api-session";
import { getDuelSymbolPrice } from "@/lib/prices";
import { computeDirectionalReturnPct, TIMEFRAME_CONFIG } from "@/lib/scoring";
import { getGameStore } from "@/lib/store/game-store";

export async function GET(request: Request) {
  const { player } = await ensureRequestPlayer();
  const { searchParams } = new URL(request.url);
  const duelId = searchParams.get("duelId");
  if (!duelId) {
    return NextResponse.json({ error: "duelId is required" }, { status: 400 });
  }

  const store = getGameStore();
  const duel = await store.getDuelRecord(duelId);
  if (!duel || !duel.p1Symbol || !duel.p2Symbol) {
    return NextResponse.json({ error: "Duel not live" }, { status: 404 });
  }

  const nowMs = Date.now();
  const meta = TIMEFRAME_CONFIG[duel.timeframe];
  const isP2 = duel.player2Id === player.id;

  const [p1Price, p2Price] = await Promise.all([
    duel.status === "settled" && duel.p1ExitPrice !== null
      ? Promise.resolve(duel.p1ExitPrice)
      : getDuelSymbolPrice({
          symbol: duel.p1Symbol,
          priceSource: duel.priceSource,
          replayTapeId: duel.replayTapeId,
          replaySeed: duel.replaySeed,
          startedAt: duel.startedAt,
          durationMs: meta.durationMs,
          atMs: nowMs,
        }),
    duel.status === "settled" && duel.p2ExitPrice !== null
      ? Promise.resolve(duel.p2ExitPrice)
      : getDuelSymbolPrice({
          symbol: duel.p2Symbol,
          priceSource: duel.priceSource,
          replayTapeId: duel.replayTapeId,
          replaySeed: duel.replaySeed,
          startedAt: duel.startedAt,
          durationMs: meta.durationMs,
          atMs: nowMs,
        }),
  ]);

  const p1Ret = computeDirectionalReturnPct(
    duel.p1EntryPrice ?? p1Price,
    p1Price,
    duel.p1Direction ?? "up"
  );
  const p2Ret = computeDirectionalReturnPct(
    duel.p2EntryPrice ?? p2Price,
    p2Price,
    duel.p2Direction ?? "up"
  );

  if (duel.status === "live" && duel.startedAt && duel.endsAt) {
    const startMs = new Date(duel.startedAt).getTime();
    const endMs = new Date(duel.endsAt).getTime();
    const progress = (nowMs - startMs) / Math.max(1000, endMs - startMs);
    if (progress >= 0) {
      store.recordLiveSample(duel.id, progress, p1Ret, p2Ret);
    }
  }

  return NextResponse.json({
    duelId: duel.id,
    status: duel.status,
    serverNow: nowMs,
    myPrice: isP2 ? p2Price : p1Price,
    myReturnPct: isP2 ? p2Ret : p1Ret,
    opponentPrice: isP2 ? p1Price : p2Price,
    opponentReturnPct: isP2 ? p1Ret : p2Ret,
  });
}
