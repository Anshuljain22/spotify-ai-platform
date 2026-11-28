import { forceCollide, forceManyBody, forceSimulation, forceX, forceY, quadtree, type Quadtree, type SimulationNodeDatum } from "d3";
import { mulberry32 } from "@/lib/mock/generate";
import type { ArtistGraph } from "@/lib/types";

export type StarNode = SimulationNodeDatum & {
  id: string;
  name: string;
  plays: number;
  share: number;
  r: number;
  cluster: string;
  ci: number;
  rank: number;
  country: string;
  genres: string[];
  x: number;
  y: number;
};

export type Centre = { name: string; x: number; y: number; share: number };

// Static force layout, solved once up-front. Rendering afterwards is just pan/zoom of fixed positions,
// which keeps 500+ stars at 60fps on Canvas.
export function layoutConstellation(data: ArtistGraph): { nodes: StarNode[]; centres: Centre[]; tree: Quadtree<StarNode> } {
  const rnd = mulberry32(42);
  const R = 400;
  const centres: Centre[] = data.clusters.map((c, i) => {
    const a = (i / data.clusters.length) * Math.PI * 2 - Math.PI / 2;
    return { name: c.name, x: Math.cos(a) * R, y: Math.sin(a) * R * 0.78, share: c.share };
  });
  const ci = new Map(data.clusters.map((c, i) => [c.name, i]));
  const nodes: StarNode[] = data.nodes.map((n, rank) => {
    const k = ci.get(n.cluster) ?? 0;
    return {
      ...n,
      r: 1.5 + Math.sqrt(n.plays) * 1.05,
      ci: k,
      rank,
      x: centres[k].x + (rnd() - 0.5) * 120,
      y: centres[k].y + (rnd() - 0.5) * 120,
    };
  });
  const sim = forceSimulation<StarNode>(nodes)
    .force("x", forceX<StarNode>((d) => centres[d.ci].x).strength(0.085))
    .force("y", forceY<StarNode>((d) => centres[d.ci].y).strength(0.085))
    .force("charge", forceManyBody<StarNode>().strength(-1.2))
    .force("collide", forceCollide<StarNode>((d) => d.r + 1.4).iterations(2))
    .stop();
  for (let i = 0; i < 260; i++) sim.tick();
  const tree = quadtree<StarNode>()
    .x((d) => d.x)
    .y((d) => d.y)
    .addAll(nodes);
  return { nodes, centres, tree };
}
