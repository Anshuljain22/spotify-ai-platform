"use client";

import { select, zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from "d3";
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { useRoom } from "@/lib/store";
import { hexToRgb, hslToHex, rgbToHsl } from "@/lib/theme/extract";
import type { ArtistGraph } from "@/lib/types";
import { layoutConstellation, type StarNode } from "@/lib/viz/layout";

export type StarApi = { zoomBy: (k: number) => void; reset: () => void; snapshot: () => void };

const rgba = (hex: string, a: number) => {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
};

export function StarMap({ data, selectedId, onSelect, apiRef }: { data: ArtistGraph; selectedId: string | null; onSelect: (id: string | null) => void; apiRef: MutableRefObject<StarApi | null> }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const layout = useMemo(() => layoutConstellation(data), [data]);
  const palette = useRoom((s) => s.palette);
  const [hover, setHover] = useState<{ node: StarNode; x: number; y: number } | null>(null);

  const tf = useRef<ZoomTransform>(zoomIdentity);
  const size = useRef({ w: 0, h: 0, dpr: 1 });
  const hoverNode = useRef<StarNode | null>(null);
  const selRef = useRef<string | null>(selectedId);
  const drawRef = useRef<() => void>(() => {});
  const rafRef = useRef(0);
  const zoomRef = useRef<ZoomBehavior<HTMLCanvasElement, unknown> | null>(null);
  const initial = useRef<ZoomTransform>(zoomIdentity);

  const schedule = () => {
    if (!rafRef.current) rafRef.current = requestAnimationFrame(() => ((rafRef.current = 0), drawRef.current()));
  };

  // palette-aware cluster colours: analogous hues around the album accent
  const colours = useMemo(() => {
    const [r, g, b] = hexToRgb(palette.accent);
    const [h] = rgbToHsl(r, g, b);
    const n = layout.centres.length;
    return layout.centres.map((_, i) => hslToHex((h + (i / n) * 170 - 50 + 360) % 360, 0.62, 0.66));
  }, [palette.accent, layout.centres]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const { nodes, centres } = layout;
    // canvas can't resolve CSS var() in ctx.font, so read the real next/font family names
    const cs = getComputedStyle(document.documentElement);
    const mono = cs.getPropertyValue("--font-jbmono").trim() || "ui-monospace, monospace";
    const serif = cs.getPropertyValue("--font-instrument").trim() || "Georgia, serif";

    drawRef.current = () => {
      const { w, h, dpr } = size.current;
      const t = tf.current;
      const k = t.k;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w * dpr, h * dpr);
      ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * t.x, dpr * t.y);
      const x0 = -t.x / k - 40, x1 = (w - t.x) / k + 40, y0 = -t.y / k - 40, y1 = (h - t.y) / k + 40;

      centres.forEach((c, i) => {
        const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, 190);
        g.addColorStop(0, rgba(colours[i], 0.1));
        g.addColorStop(1, rgba(colours[i], 0));
        ctx.fillStyle = g;
        ctx.fillRect(c.x - 190, c.y - 190, 380, 380);
      });

      for (const n of nodes) {
        if (n.rank < 14 || n.x < x0 || n.x > x1 || n.y < y0 || n.y > y1) continue;
        ctx.globalAlpha = n.plays <= 1 ? 0.38 : n.plays <= 3 ? 0.62 : 0.88;
        ctx.fillStyle = colours[n.ci];
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, 6.2832);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "lighter";
      for (const n of nodes) {
        if (n.rank >= 14) break;
        const R = n.r * 5;
        const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, R);
        g.addColorStop(0, rgba(colours[n.ci], 0.6));
        g.addColorStop(0.3, rgba(colours[n.ci], 0.22));
        g.addColorStop(1, rgba(colours[n.ci], 0));
        ctx.fillStyle = g;
        ctx.fillRect(n.x - R, n.y - R, R * 2, R * 2);
        ctx.fillStyle = rgba(palette.light, 0.95);
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r * 0.6, 0, 6.2832);
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";

      const ring = (n: StarNode, dash: boolean) => {
        ctx.strokeStyle = palette.light;
        ctx.lineWidth = 1.4 / k;
        ctx.setLineDash(dash ? [3 / k, 3 / k] : []);
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r + 5 / k, 0, 6.2832);
        ctx.stroke();
        ctx.setLineDash([]);
      };
      const sel = selRef.current ? nodes.find((n) => n.id === selRef.current) : null;
      if (sel) ring(sel, false);
      if (hoverNode.current && hoverNode.current !== sel) ring(hoverNode.current, true);

      // labels in screen space so they stay crisp and a constant size
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.textBaseline = "middle";
      ctx.font = `10px ${mono}`;
      ctx.fillStyle = rgba(palette.light, 0.38);
      centres.forEach((c) => {
        const sx = c.x * k + t.x;
        const sy = c.y * k + t.y;
        ctx.textAlign = "center";
        ctx.fillText(c.name.toUpperCase().split("").join(" "), sx, sy - 150 * k < 12 ? sy - 150 * k + 12 : sy - 150 * k);
      });
      ctx.textAlign = "left";
      ctx.font = `italic 15px ${serif}`;
      for (const n of nodes) {
        const show = n.rank < 10 || (k > 2 && n.r * k > 9) || (k > 5 && n.r * k > 5);
        if (!show) continue;
        const sx = n.x * k + t.x;
        const sy = n.y * k + t.y;
        if (sx < -50 || sx > w + 50 || sy < -20 || sy > h + 20) continue;
        ctx.fillStyle = rgba(palette.light, n.rank < 10 ? 0.92 : 0.75);
        ctx.fillText(n.name, sx + n.r * k * 0.6 + 8, sy);
      }
    };
    schedule();
  }, [layout, colours, palette.light]);

  // sizing + zoom behaviour
  useEffect(() => {
    const el = wrap.current!;
    const canvas = canvasRef.current!;
    const sel = select(canvas);
    const z = zoom<HTMLCanvasElement, unknown>()
      .scaleExtent([0.25, 16])
      .filter((e: Event) => {
        const ev = e as WheelEvent;
        if (e.type === "wheel") return ev.ctrlKey || ev.metaKey; // let the page scroll normally
        return !(ev as MouseEvent).button;
      })
      .on("zoom", (e) => {
        tf.current = e.transform;
        schedule();
      });
    zoomRef.current = z;
    sel.call(z);

    const resize = () => {
      const r = el.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      size.current = { w: r.width, h: r.height, dpr };
      canvas.width = Math.floor(r.width * dpr);
      canvas.height = Math.floor(r.height * dpr);
      const k0 = Math.min(r.width / 1180, r.height / 960);
      initial.current = zoomIdentity.translate(r.width / 2, r.height / 2).scale(k0);
      if (tf.current === zoomIdentity) sel.call(z.transform, initial.current);
      schedule();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    apiRef.current = {
      zoomBy: (f) => void sel.transition().duration(300).call(z.scaleBy, f),
      reset: () => void sel.transition().duration(700).call(z.transform, initial.current),
      snapshot: () => {
        const { w, h, dpr } = size.current;
        const out = document.createElement("canvas");
        const head = 150 * dpr;
        out.width = canvas.width;
        out.height = canvas.height + head;
        const c = out.getContext("2d")!;
        const p = useRoom.getState().palette;
        c.fillStyle = p.shadow;
        c.fillRect(0, 0, out.width, out.height);
        c.drawImage(canvas, 0, head);
        c.fillStyle = p.light;
        c.font = `${54 * dpr}px Georgia, serif`;
        c.fillText("My listening constellation", 40 * dpr, 80 * dpr);
        c.font = `${12 * dpr}px ui-monospace, monospace`;
        c.fillStyle = rgba(p.light, 0.6);
        c.fillText(`${data.nodes.length} ARTISTS · TOP 5 = ${Math.round(data.top5Share * 100)}% · OBSERVED PLAYS`, 40 * dpr, 112 * dpr);
        c.fillText("THE LISTENING ROOM", out.width - 220 * dpr, 112 * dpr);
        void w;
        void h;
        out.toBlob((b) => {
          if (!b) return;
          const a = document.createElement("a");
          a.href = URL.createObjectURL(b);
          a.download = "listening-constellation.png";
          a.click();
          URL.revokeObjectURL(a.href);
        });
      },
    };
    return () => {
      ro.disconnect();
      sel.on(".zoom", null);
      apiRef.current = null;
    };
  }, [apiRef, data]);

  // external selection → ring + fly-to
  useEffect(() => {
    selRef.current = selectedId;
    schedule();
    if (!selectedId || !zoomRef.current) return;
    const n = layout.nodes.find((x) => x.id === selectedId);
    if (!n) return;
    const { w, h } = size.current;
    const k = Math.max(tf.current.k, 2.4);
    const px = w > 760 ? w * 0.36 : w / 2;
    const py = w > 760 ? h / 2 : h * 0.32;
    select(canvasRef.current!)
      .transition()
      .duration(800)
      .call(zoomRef.current.transform, zoomIdentity.translate(px, py).scale(k).translate(-n.x, -n.y));
  }, [selectedId, layout]);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  const pick = (e: React.PointerEvent | React.MouseEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    const t = tf.current;
    const [wx, wy] = t.invert([px, py]);
    const cand = layout.tree.find(wx, wy, 34 / t.k);
    if (cand && Math.hypot(cand.x - wx, cand.y - wy) <= cand.r + 5 / t.k) return { node: cand, px, py };
    return { node: null, px, py };
  };

  return (
    <div ref={wrap} className="absolute inset-0">
      <canvas
        ref={canvasRef}
        className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
        role="img"
        aria-label={`Artist constellation: ${data.nodes.length} artists clustered by genre. Use the ranked list view for a keyboard-accessible version.`}
        onPointerMove={(e) => {
          if (e.buttons) return;
          const { node, px, py } = pick(e);
          if (node !== hoverNode.current) {
            hoverNode.current = node;
            schedule();
          }
          setHover(node ? { node, x: px, y: py } : null);
        }}
        onPointerLeave={() => {
          hoverNode.current = null;
          setHover(null);
          schedule();
        }}
        onClick={(e) => onSelect(pick(e).node?.id ?? null)}
      />
      {hover && (
        <div className="label pointer-events-none absolute z-10 border hair bg-shade/90 px-3 py-2 backdrop-blur" style={{ left: Math.min(hover.x + 14, size.current.w - 190), top: hover.y + 14 }}>
          <div className="serif text-lg normal-case tracking-normal">{hover.node.name}</div>
          <div className="opacity-60">{hover.node.plays} observed · {(hover.node.share * 100).toFixed(1)}%</div>
        </div>
      )}
    </div>
  );
}
