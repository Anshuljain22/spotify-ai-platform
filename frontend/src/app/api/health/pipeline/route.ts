import { health } from "@/lib/server/room";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json(await health());
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 500 });
  }
}
