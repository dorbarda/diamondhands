import { NextResponse } from "next/server";
import {
  buildSessionCookie,
  detectCountryFromHeaders,
  readPlayerIdFromCookies,
} from "@/lib/guest-auth";
import { getGameStore } from "@/lib/store/game-store";
import type { PlayerProfile } from "@/lib/types";

export async function ensureRequestPlayer(): Promise<{
  player: PlayerProfile;
  shouldSetCookie: boolean;
}> {
  const existingId = await readPlayerIdFromCookies();
  const country = await detectCountryFromHeaders();
  const store = getGameStore();
  const hadExisting = Boolean(existingId && store.getPlayer(existingId));
  const player = store.getOrCreatePlayer(existingId, country);
  return { player, shouldSetCookie: !hadExisting };
}

export function jsonWithSession(
  body: unknown,
  player: PlayerProfile,
  shouldSetCookie: boolean,
  status = 200
): NextResponse {
  const res = NextResponse.json(body, { status });
  if (shouldSetCookie) {
    res.cookies.set(buildSessionCookie(player.id));
  }
  return res;
}
