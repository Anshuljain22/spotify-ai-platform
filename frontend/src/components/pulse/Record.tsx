"use client";

import { motion, useMotionValue, useSpring } from "motion/react";
import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/hooks/room";
import { coverUrl } from "@/lib/cover";

type Props = { seed: number | null; artUrl?: string; spinning: boolean; progress: number; lifted: boolean; tiltX: number; tiltY: number };

export function Record({ seed, artUrl, spinning, progress, lifted, tiltX, tiltY }: Props) {
  const disc = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const spin = useRef(spinning);
  spin.current = spinning && !reduced;

  // Angular velocity eases like a platter: slow spin-up, long coast-down.
  useEffect(() => {
    let angle = 0;
    let vel = 0;
    let last = performance.now();
    let raf = 0;
    const loop = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      const target = spin.current ? 200 : 0; // 33⅓ rpm
      vel += (target - vel) * Math.min(1, dt * (spin.current ? 1.4 : 0.8));
      angle = (angle + vel * dt) % 360;
      if (disc.current) disc.current.style.transform = `rotate(${angle}deg)`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const rx = useSpring(useMotionValue(0), { stiffness: 80, damping: 14 });
  const ry = useSpring(useMotionValue(0), { stiffness: 80, damping: 14 });
  useEffect(() => {
    rx.set(tiltX);
    ry.set(tiltY);
  }, [tiltX, tiltY, rx, ry]);

  const arm = lifted ? -16 : 1 + progress * 13;
  const C = 2 * Math.PI * 47;

  return (
    <motion.div style={{ rotateX: rx, rotateY: ry, transformPerspective: 1200 }} className="relative aspect-square w-[min(80vw,620px)] select-none">
      <div className="absolute inset-0 rounded-full shadow-[0_40px_120px_-20px_rgba(0,0,0,0.9),0_0_0_1px_rgba(255,255,255,0.05)]" />
      <div ref={disc} className="absolute inset-0 rounded-full will-change-transform" style={{ background: "#0a0806" }}>
        <div
          className="absolute inset-0 rounded-full"
          style={{
            background:
              "repeating-radial-gradient(circle at center, rgba(255,255,255,0.045) 0 1px, transparent 1px 3px), repeating-radial-gradient(circle at center, rgba(0,0,0,0.5) 0 7px, transparent 7px 14px)",
          }}
        />
        <div className="absolute left-1/2 top-1/2 aspect-square w-[36%] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full border border-black/60">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {seed !== null ? <img src={coverUrl(seed, artUrl)} alt="" className="h-full w-full object-cover" draggable={false} /> : <div className="h-full w-full bg-dom/60" />}
          <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle,transparent_0_6%,rgba(0,0,0,0.25)_7%,transparent_30%)]" />
        </div>
        <div className="absolute left-1/2 top-1/2 h-[3.2%] w-[3.2%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0a0806] ring-1 ring-white/30" />
      </div>
      {/* sheen stays still while the vinyl turns */}
      <div
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{ background: "conic-gradient(from 25deg, transparent 0 18%, rgba(255,255,255,0.11) 24%, transparent 31% 68%, rgba(255,255,255,0.09) 74%, transparent 81%)" }}
      />
      {/* progress = the groove you've already travelled */}
      <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r="47" fill="none" stroke="var(--c-accent)" strokeOpacity=".16" strokeWidth=".5" />
        <circle cx="50" cy="50" r="47" fill="none" stroke="var(--c-accent)" strokeWidth=".9" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - progress)} style={{ transition: "stroke-dashoffset .3s linear", filter: "drop-shadow(0 0 1.5px var(--c-accent))" }} />
      </svg>
      {/* tonearm */}
      <motion.svg
        viewBox="0 0 100 130"
        className="pointer-events-none absolute -right-[10%] -top-[8%] hidden h-[62%] w-[34%] overflow-visible sm:block"
        style={{ transformOrigin: "78% 10%" }}
        animate={{ rotate: arm }}
        transition={{ type: "spring", stiffness: 40, damping: 12 }}
        aria-hidden
      >
        <circle cx="78" cy="13" r="10" fill="#14100b" stroke="var(--c-light)" strokeOpacity=".35" />
        <circle cx="78" cy="13" r="3" fill="var(--c-accent)" />
        <path d="M78 13 L60 96 L52 112" stroke="#d8cdb8" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="42" y="108" width="16" height="9" rx="1.5" transform="rotate(-18 50 112)" fill="#14100b" stroke="var(--c-light)" strokeOpacity=".5" />
      </motion.svg>
    </motion.div>
  );
}
