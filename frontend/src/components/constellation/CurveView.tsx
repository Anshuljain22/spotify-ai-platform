"use client";

import { line, scaleLinear, scaleSqrt } from "d3";
import type { ArtistGraph } from "@/lib/types";

// Lorenz-style concentration curve. x is sqrt-scaled so the head of the distribution has room to breathe.
export function CurveView({ data }: { data: ArtistGraph }) {
  const W = 900;
  const H = 440;
  const m = { l: 56, r: 28, t: 28, b: 48 };
  const N = data.curve.length;
  const x = scaleSqrt().domain([0, N]).range([m.l, W - m.r]);
  const y = scaleLinear().domain([0, 1]).range([H - m.b, m.t]);
  const path = line<{ rank: number; cum: number }>()
    .x((d) => x(d.rank))
    .y((d) => y(d.cum))([{ rank: 0, cum: 0 }, ...data.curve]);
  const marks = [1, 5, 10, 25, 50, 100].filter((r) => r <= N);
  return (
    <figure className="w-full" aria-label="Concentration curve: cumulative share of observed plays by artist rank">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <line x1={m.l} x2={W - m.r} y1={y(t)} y2={y(t)} stroke="var(--c-light)" strokeOpacity=".1" />
            <text x={m.l - 10} y={y(t) + 4} textAnchor="end" className="label" fill="var(--c-light)" fillOpacity=".5" fontSize="10">{Math.round(t * 100)}%</text>
          </g>
        ))}
        <line x1={x(0)} y1={y(0)} x2={x(N)} y2={y(1)} stroke="var(--c-light)" strokeOpacity=".25" strokeDasharray="4 6" />
        <path d={`${path} L${x(N)},${y(0)} L${x(0)},${y(0)}Z`} fill="var(--c-accent)" fillOpacity=".1" />
        <path d={path ?? ""} fill="none" stroke="var(--c-accent)" strokeWidth="2" style={{ filter: "drop-shadow(0 0 6px var(--c-accent))" }} />
        {marks.map((r, i) => {
          const c = data.curve[r - 1];
          const up = i % 2 === 0;
          return (
            <g key={r}>
              <line x1={x(r)} x2={x(r)} y1={y(c.cum)} y2={H - m.b} stroke="var(--c-accent)" strokeOpacity=".35" strokeDasharray="2 4" />
              <circle cx={x(r)} cy={y(c.cum)} r="4.5" fill="var(--c-shadow)" stroke="var(--c-accent)" strokeWidth="1.6" />
              <text x={x(r) + 8} y={y(c.cum) + (up ? 20 : 34)} fill="var(--c-light)" fontSize="13" className="serif">
                {r} {r === 1 ? "artist" : "artists"} = {Math.round(c.cum * 100)}%
              </text>
              <text x={x(r)} y={H - m.b + 18} textAnchor="middle" fill="var(--c-light)" fillOpacity=".5" fontSize="10" className="label">{r}</text>
            </g>
          );
        })}
        <text x={W - m.r} y={H - 8} textAnchor="end" fill="var(--c-light)" fillOpacity=".4" fontSize="10" className="label">artist rank (sqrt scale) →</text>
      </svg>
      <figcaption className="label mt-2 opacity-60">
        {data.top5Share > 0 && <>5 artists = {Math.round(data.top5Share * 100)}% of your observed listening. The straight dashed line is a perfectly even taste.</>}
      </figcaption>
    </figure>
  );
}
