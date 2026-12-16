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
  const store = getGameStore();
  const existing = existingId ? store.getPlayer(existingId) : null;

  // Detect country via IP on new players, or once for existing players who haven't manually picked a country
  if (existing && (existing.countryManual || existing.countryAutoDetected)) {
    store.touchPresence(existing.id);
    return { player: existing, shouldSetCookie: false };
  }

  const { countryCode, detectedViaIp } = await detectCountryFromHeaders();
  const player = store.getOrCreatePlayer(existingId, countryCode, detectedViaIp);
  return { player, shouldSetCookie: !existing };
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
