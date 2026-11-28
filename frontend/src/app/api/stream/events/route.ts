import { recentEvents, subscribe, tick } from "@/lib/server/room";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// SSE: track-change events fan out as four stage events (spotify → kafka → spark → iceberg).
export async function GET(req: Request) {
  await tick();
  const enc = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream({
    start(controller) {
      const send = (data: unknown, event?: string) => {
        try {
          controller.enqueue(enc.encode(`${event ? `event: ${event}\n` : ""}data: ${JSON.stringify(data)}\n\n`));
        } catch {
          cleanup();
        }
      };
      send({ events: recentEvents(24) }, "hello");
      const unsub = subscribe((e) => send(e, "stage"));
      const timer = setInterval(() => {
        void tick();
        try {
          controller.enqueue(enc.encode(`: keepalive\n\n`));
        } catch {
          cleanup();
        }
      }, 1000);
      cleanup = () => {
        clearInterval(timer);
        unsub();
        try {
          controller.close();
        } catch {}
      };
      req.signal.addEventListener("abort", () => cleanup());
    },
    cancel() {
      cleanup();
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" },
  });
}
