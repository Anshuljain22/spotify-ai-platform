"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/hooks/room";
import { useRoom } from "@/lib/store";
import { hexToRgb } from "@/lib/theme/extract";

// Procedural visualizer: no audio analysis (Spotify no longer exposes it to new apps).
// Driven by palette + progress_ms + a pseudo-tempo derived from the track seed.
export function Visualizer() {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const low = (navigator.hardwareConcurrency ?? 8) <= 4;
    const dpr = Math.min(window.devicePixelRatio || 1, low ? 1 : 1.5);
    const ribbons = low ? 3 : 6;
    const step = low ? 16 : 8;
    let w = 0;
    let h = 0;
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      w = r.width;
      h = r.height;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const p0 = useRoom.getState().palette;
    const cols = [hexToRgb(p0.dominant), hexToRgb(p0.accent), hexToRgb(p0.light)];
    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(canvas);

    const rings: { born: number }[] = [];
    let lastBeat = -1;
    let amp = 0.25;
    let raf = 0;
    const t0 = performance.now();

    const frame = (nowT: number) => {
      raf = requestAnimationFrame(frame);
      if (!visible) return;
      const st = useRoom.getState();
      const playing = st.now?.status === "playing";
      const seed = st.now?.track?.seed ?? 0;
      const bpm = 84 + (seed % 60);
      const prog = playing && st.now ? st.now.progressMs + (Date.now() - st.receivedAt) : 0;
      const t = (reduced ? 4000 : prog + (nowT - t0) * 0.35) / 1000;
      const target = [st.palette.dominant, st.palette.accent, st.palette.light].map(hexToRgb);
      for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) cols[i][k] += (target[i][k] - cols[i][k]) * 0.05;

      const beatPos = (prog / 1000) * (bpm / 60);
      const beatIdx = Math.floor(beatPos);
      const phase = beatPos - beatIdx;
      const pulse = playing ? Math.exp(-phase * 5) : 0;
      if (playing && beatIdx !== lastBeat) {
        lastBeat = beatIdx;
        if (beatIdx % 2 === 0 && !reduced) rings.push({ born: nowT });
        if (rings.length > (low ? 3 : 6)) rings.shift();
      }
      amp += ((playing ? 0.55 + pulse * 0.35 : 0.18) - amp) * 0.06;

      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      const cx = w > 800 ? w * 0.68 : w * 0.5;
      const cy = w > 800 ? h * 0.5 : h * 0.32;

      for (let i = 0; i < ribbons; i++) {
        const c = cols[i % 3].map(Math.round);
        ctx.beginPath();
        for (let x = 0; x <= w + step; x += step) {
          const nx = x / w;
          const y =
            h * (0.5 + (i - ribbons / 2) * 0.045) +
            Math.sin(nx * (3 + i * 0.7) + t * (0.5 + i * 0.12) + i) * h * 0.09 * amp +
            Math.sin(nx * 9 - t * 0.9 + i * 2) * h * 0.03 * amp * (1 + pulse);
          x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${0.16 + (i % 3) * 0.05})`;
        ctx.lineWidth = 1.4 + (i % 2);
        ctx.stroke();
      }

      for (const r of rings) {
        const age = (nowT - r.born) / 2600;
        if (age > 1) continue;
        const c = cols[1].map(Math.round);
        ctx.beginPath();
        ctx.arc(cx, cy, Math.min(w, h) * (0.3 + age * 0.55), 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${(1 - age) * 0.35})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.min(w, h) * (0.55 + pulse * 0.06));
      const d = cols[0].map(Math.round);
      g.addColorStop(0, `rgba(${d[0]},${d[1]},${d[2]},${0.28 * (playing ? 1 : 0.5)})`);
      g.addColorStop(1, `rgba(${d[0]},${d[1]},${d[2]},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      if (reduced) cancelAnimationFrame(raf);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [reduced]);

  return <canvas ref={ref} aria-hidden className="absolute inset-0 h-full w-full" />;
}
