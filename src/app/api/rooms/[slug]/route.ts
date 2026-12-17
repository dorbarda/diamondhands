import { NextResponse } from "next/server";
import { ensureRequestPlayer, jsonWithSession } from "@/lib/api-session";
import { checkRateLimit, getRequestIp } from "@/lib/rate-limit";
import { getGameStore } from "@/lib/store/game-store";
import type { Direction } from "@/lib/types";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const store = getGameStore();
  store.joinRoom(slug, player.id);
  const room = await store.getRoomView(slug, player.id);
  if (!room) {
    return jsonWithSession({ error: "Arena room not found" }, player, shouldSetCookie, 404);
  }
  return jsonWithSession({ room }, player, shouldSetCookie);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const rl = checkRateLimit(`room-act:${getRequestIp(request)}`, 40, 30_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many requests — slow down a bit." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const { slug } = await context.params;
  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const store = getGameStore();
  const body = (await request.json().catch(() => ({}))) as {
    action?: "join" | "start" | "pick" | "chat";
    timeframe?: "30s" | "1m";
    fillBots?: boolean;
    symbol?: string;
    direction?: Direction;
    text?: string;
  };

  if (body.action === "start") {
    const tf = body.timeframe === "1m" ? "1m" : "30s";
    const room = await store.startRoomRound(slug, player.id, tf, Boolean(body.fillBots));
    if (!room) {
      return jsonWithSession({ error: "Unable to start party round" }, player, shouldSetCookie, 403);
    }
    return jsonWithSession({ room }, player, shouldSetCookie);
  }

  if (body.action === "pick") {
    if (!body.symbol || (body.direction !== "up" && body.direction !== "down")) {
      return jsonWithSession({ error: "Symbol and direction are required" }, player, shouldSetCookie, 400);
    }
    try {
      const room = await store.submitRoomPick(slug, player.id, body.symbol, body.direction);
      if (!room) {
        return jsonWithSession({ error: "Room not found" }, player, shouldSetCookie, 404);
      }
      return jsonWithSession({ room }, player, shouldSetCookie);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Invalid ticker";
      return jsonWithSession({ error: msg }, player, shouldSetCookie, 400);
    }
  }

  if (body.action === "chat") {
    if (typeof body.text !== "string" || !body.text.trim()) {
      return jsonWithSession({ error: "Message is required" }, player, shouldSetCookie, 400);
    }
    const res = store.addRoomChat(slug, player.id, body.text);
    if (!res.ok) {
      return jsonWithSession({ error: res.error }, player, shouldSetCookie, res.status);
    }
    return jsonWithSession({ message: res.message }, player, shouldSetCookie);
  }

  const room = store.joinRoom(slug, player.id);
  if (!room) {
    return jsonWithSession({ error: "Room not found" }, player, shouldSetCookie, 404);
  }
  return jsonWithSession({ room }, player, shouldSetCookie);
}
