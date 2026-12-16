import { ensureRequestPlayer, jsonWithSession } from "@/lib/api-session";
import { getGameStore } from "@/lib/store/game-store";

export async function POST(request: Request) {
  const { player, shouldSetCookie } = await ensureRequestPlayer();
  const body = (await request.json().catch(() => ({}))) as { queueId?: string };
  if (body.queueId) {
    getGameStore().cancelQueueTicket(body.queueId, player.id);
  }
  return jsonWithSession({ ok: true }, player, shouldSetCookie);
}
