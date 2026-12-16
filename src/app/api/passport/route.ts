import { ensureRequestPlayer, jsonWithSession } from "@/lib/api-session";
import { getGameStore } from "@/lib/store/game-store";

export async function GET() {
  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const passport = getGameStore().getPassport(player.id);
  return jsonWithSession({ passport }, player, shouldSetCookie);
}
