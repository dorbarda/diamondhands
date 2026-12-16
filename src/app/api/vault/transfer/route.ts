import { NextResponse } from "next/server";
import { ensureRequestPlayer, jsonWithSession } from "@/lib/api-session";
import {
  buildSessionCookie,
  signPlayerId,
  verifySessionToken,
} from "@/lib/guest-auth";
import { getGameStore } from "@/lib/store/game-store";

export async function GET() {
  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const backupKey = signPlayerId(player.id);
  return jsonWithSession({ backupKey }, player, shouldSetCookie);
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { backupKey?: string };
  const token = (body.backupKey || "").trim();
  const verifiedId = verifySessionToken(token);
  if (!verifiedId) {
    return NextResponse.json({ error: "Invalid Vault Backup Key." }, { status: 400 });
  }

  const player = getGameStore().getPlayer(verifiedId);
  if (!player || player.isBot) {
    return NextResponse.json(
      { error: "No World Vault found for this key on this server." },
      { status: 404 }
    );
  }

  const res = NextResponse.json({ player });
  res.cookies.set(buildSessionCookie(player.id));
  return res;
}
