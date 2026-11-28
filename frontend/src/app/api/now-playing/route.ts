import { act, snapshot } from "@/lib/server/room";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json(await snapshot());
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { action?: string };
    if (body.action !== "next" && body.action !== "pause" && body.action !== "resume") {
      return Response.json({ error: "action must be next | pause | resume" }, { status: 400 });
    }
    return Response.json(await act(body.action));
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 500 });
  }
}
