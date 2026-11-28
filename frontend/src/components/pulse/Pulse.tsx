"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { Record } from "@/components/pulse/Record";
import { Visualizer } from "@/components/pulse/Visualizer";
import { cue, timeAgo, useProgress } from "@/hooks/room";
import { useRoom } from "@/lib/store";

const mmss = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function Title({ text }: { text: string }) {
  const long = text.length > 15;
  const size = "text-[clamp(3.6rem,10.5vw,10rem)]";
  if (!long) return <h1 className={`display ${size} break-words`}>{text}</h1>;
  return (
    <h1 className={`display ${size} overflow-hidden`} aria-label={text}>
      <span className="marquee" aria-hidden>
        <span className="pr-[0.6em]">{text}</span>
        <span className="pr-[0.6em]">{text}</span>
      </span>
    </h1>
  );
}

export function Pulse() {
  const now = useRoom((s) => s.now);
  const offline = useRoom((s) => s.offline);
  const progressMs = useProgress(10);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const track = now?.track ?? null;
  const status = now?.status ?? "idle";
  const spinning = status === "playing";
  const prog = track ? Math.min(1, progressMs / track.durationMs) : 0;
  const booting = !now;
  const idle = status === "idle" && !booting;
  const shown = track ?? now?.lastTrack ?? null;

  return (
    <section
      id="pulse"
      className="relative flex min-h-[100svh] flex-col justify-center overflow-hidden pt-24"
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const x = Math.round(((e.clientY - r.top) / r.height - 0.5) * -14);
        const y = Math.round(((e.clientX - r.left) / r.width - 0.5) * 16);
        setTilt((t) => (t.x === x && t.y === y ? t : { x, y }));
      }}
    >
      <Visualizer />
      <div className="relative z-10 mx-auto grid w-full max-w-[1500px] items-center gap-6 px-4 md:px-8 lg:grid-cols-[1.15fr_1fr]">
        <div className="order-2 min-w-0 lg:order-1">
          <div className="label mb-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-lite/70">
            <span className="flex items-center gap-2">
              <span className={`inline-block h-2 w-2 rounded-full ${spinning ? "bg-acc shadow-[0_0_10px_var(--c-accent)]" : "bg-lite/30"}`} />
              {idle ? "needle up" : status === "paused" ? "paused" : "now spinning"}
            </span>
            <span className="text-lite/40">side A · 33⅓</span>
            {offline && <span className="text-acc">api offline — playing from mock crate</span>}
          </div>

          {booting ? (
            <h1 className="display text-[clamp(3.6rem,10.5vw,10rem)]">Cueing<br /><span className="serif font-normal tracking-tight">up…</span></h1>
          ) : idle || !track ? (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
              <h1 className="display text-[clamp(3.6rem,10.5vw,10rem)]">Nothing<br /><span className="serif font-normal tracking-tight">spinning.</span></h1>
              <p className="serif mt-6 max-w-lg text-3xl text-lite/80">
                Last played {timeAgo(now?.lastPlayedAt ?? null)}
                {now?.lastTrack ? <> — {now.lastTrack.title}, {now.lastTrack.artist}.</> : "."}
              </p>
            </motion.div>
          ) : (
            <motion.div key={track.id} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 90, damping: 18 }}>
              <Title text={track.title} />
              <p className="mt-5 text-lite/70">
                <span className="label mr-3 opacity-70">by</span>
                <Link href={`/artist/${track.artistId}`} className="serif text-[clamp(2rem,4.6vw,4.2rem)] leading-none text-acc underline decoration-acc/30 underline-offset-8 hover:decoration-acc">
                  {track.artist}
                </Link>
              </p>
              <div className="label mt-8 flex items-center gap-4 text-lite/60">
                <span className="tabular-nums">{mmss(progressMs)}</span>
                <span className="relative h-px w-40 bg-lite/20 sm:w-64">
                  <span className="absolute inset-y-0 left-0 bg-acc" style={{ width: `${prog * 100}%` }} />
                </span>
                <span className="tabular-nums">{mmss(track.durationMs)}</span>
                <span className="hidden text-lite/40 sm:inline">· {track.album}</span>
              </div>
            </motion.div>
          )}

          <div className="mt-10 flex flex-wrap gap-2">
            <button type="button" className="btn" onClick={() => cue("next")}>Cue next track</button>
            {status === "playing" && <button type="button" className="btn" onClick={() => cue("pause")}>Lift needle</button>}
            {status === "paused" && <button type="button" className="btn" onClick={() => cue("resume")}>Drop needle</button>}
            <Link href="/booth" className="btn">Ask the Booth →</Link>
          </div>
          <p className="label mt-6 max-w-md text-lite/40">
            Demo transport: tracks change on their own and on cue. Each change travels the pipeline strip below — Spotify → Kafka → Spark → Iceberg.
          </p>
        </div>

        <div className="order-1 flex justify-center lg:order-2">
          <Record seed={shown?.seed ?? null} artUrl={shown?.artUrl} spinning={spinning} progress={prog} lifted={idle} tiltX={tilt.x} tiltY={tilt.y} />
        </div>
      </div>
      <div className="label relative z-10 mx-auto mt-10 flex w-full max-w-[1500px] justify-between px-4 text-lite/40 md:px-8">
        <span>scroll ↓ the room keeps going</span>
        <span className="hidden sm:inline">visualizer is procedural · no audio analysis</span>
      </div>
    </section>
  );
}
