import { artistGraph, completionTracks, hourlyMatrix, overview, savedVsListened } from "@/lib/analytics/compute";
import { getDataset } from "@/lib/server/data";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params;
  try {
    const ds = await getDataset();
    const now = Date.now();
    switch (name) {
      case "overview":
        return Response.json(overview(ds, now));
      case "artist-graph":
        return Response.json(artistGraph(ds));
      case "hourly-matrix":
        return Response.json(hourlyMatrix(ds, now));
      case "completion-tracks":
        return Response.json(completionTracks(ds));
      case "saved-vs-listened-tracks":
        return Response.json(savedVsListened(ds));
      default:
        return Response.json({ error: `unknown analytics view: ${name}` }, { status: 404 });
    }
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 500 });
  }
}
