import { getGameStore, type DuelEventPayload } from "@/lib/store/game-store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const duelId = searchParams.get("duelId");
  const queueId = searchParams.get("queueId");
  const roomSlug = searchParams.get("roomSlug")?.toLowerCase() ?? null;
  const store = getGameStore();
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const send = (payload: unknown) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        } catch {
          // Stream closed
        }
      };

      send({ type: "connected", ts: Date.now() });

      const onEvent = (evt: DuelEventPayload) => {
        if (duelId && evt.duelId === duelId) {
          send(evt);
        } else if (queueId && evt.queueId === queueId) {
          send(evt);
        } else if (roomSlug && evt.roomSlug === roomSlug) {
          send(evt);
        }
      };

      store.emitter.on("event", onEvent);

      const keepAlive = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": ping\n\n"));
        } catch {
          clearInterval(keepAlive);
        }
      }, 10_000);

      request.signal.addEventListener("abort", () => {
        clearInterval(keepAlive);
        store.emitter.off("event", onEvent);
        try {
          controller.close();
        } catch {
          // Already closed
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
