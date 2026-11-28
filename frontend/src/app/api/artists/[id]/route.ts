import { artistDetail } from "@/lib/analytics/compute";
import { getDataset } from "@/lib/server/data";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    const d = artistDetail(await getDataset(), id);
    if (!d) return Response.json({ error: "artist not found" }, { status: 404 });
    return Response.json(d);
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 500 });
  }
}
