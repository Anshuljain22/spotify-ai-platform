import { analystStream } from "@/lib/analyst/analyst";
import { getDataset } from "@/lib/server/data";

export const dynamic = "force-dynamic";

// NDJSON stream: tool → tool_done → token… → final. Same shape the LangGraph agent would emit.
export async function POST(req: Request) {
  let question = "";
  try {
    question = String(((await req.json()) as { question?: string }).question ?? "").slice(0, 400);
  } catch {
    return Response.json({ error: "bad json" }, { status: 400 });
  }
  if (!question.trim()) return Response.json({ error: "question required" }, { status: 400 });
  try {
    const ds = await getDataset();
    const enc = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const ev of analystStream(question, ds)) controller.enqueue(enc.encode(JSON.stringify(ev) + "\n"));
        } finally {
          controller.close();
        }
      },
    });
    return new Response(stream, { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-cache" } });
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 500 });
  }
}
