"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { timeAgo } from "@/hooks/room";
import { useRoom } from "@/lib/store";
import { STAGES, type Stage } from "@/lib/types";

const LABEL: Record<Stage, string> = { spotify: "Spotify", kafka: "Kafka", spark: "Spark", iceberg: "Iceberg" };
const DETAIL: Record<Stage, string> = {
  spotify: "Web API poller · emits on track change only",
  kafka: "topic spotify-listening · partition 0",
  spark: "Structured Streaming · micro-batch",
  iceberg: "table listening_events · append",
};

/** Shared by the persistent strip and the /pipeline deep-dive. */
export function PipelineTrack({ tall = false }: { tall?: boolean }) {
  const packet = useRoom((s) => s.packet);
  const stageAt = useRoom((s) => s.stageAt);
  const severed = useRoom((s) => s.severed);
  const [xs, setXs] = useState<number[]>([0, 0, 0, 0]);
  const [hover, setHover] = useState<Stage | null>(null);
  const [visible, setVisible] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const measure = () => {
      if (!box.current) return;
      const b = box.current.getBoundingClientRect();
      setXs(refs.current.map((r) => (r ? r.getBoundingClientRect().left - b.left + r.getBoundingClientRect().width / 2 : 0)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!packet) return;
    setVisible(true);
    if (packet.stage < 3) return;
    const t = setTimeout(() => setVisible(false), 1800);
    return () => clearTimeout(t);
  }, [packet]);

  const sevIdx = severed ? STAGES.indexOf(severed) : 99;
  const reach = packet ? xs[packet.stage] : 0;

  return (
    <div ref={box} className={`relative flex items-center justify-between ${tall ? "h-24" : "h-full"}`}>
      <div className="absolute left-0 right-0 top-1/2 h-px bg-lite/20" />
      <motion.div
        className="absolute left-0 top-1/2 h-px bg-acc shadow-[0_0_8px_var(--c-accent)]"
        animate={{ width: visible ? reach : 0, opacity: visible ? 1 : 0 }}
        transition={{ duration: 0.8, ease: "easeInOut" }}
      />
      {packet && visible && (
        <motion.span
          key={packet.eventId}
          aria-hidden
          className="absolute top-1/2 z-10 -ml-[5px] -mt-[5px] h-[10px] w-[10px] rounded-full bg-acc shadow-[0_0_14px_3px_var(--c-accent)]"
          initial={{ left: xs[0] }}
          animate={{ left: reach }}
          transition={{ duration: 0.9, ease: [0.45, 0, 0.2, 1] }}
        />
      )}
      {STAGES.map((s, i) => {
        const down = i >= sevIdx;
        return (
          <div key={s} className="relative z-[1]">
            <button
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              onMouseEnter={() => setHover(s)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(s)}
              onBlur={() => setHover(null)}
              aria-label={`${LABEL[s]}: ${down ? "down" : "up"}`}
              className="relative flex items-center gap-2 bg-shade px-2 py-1"
            >
              <span className="relative inline-block h-2 w-2">
                <span className={`absolute inset-0 rounded-full ${down ? "bg-[#e5584a]" : "bg-acc"}`} />
                {stageAt[s] && !down && <span key={stageAt[s]} className="ping-once absolute inset-0 rounded-full bg-acc" />}
              </span>
              <span className="label text-lite/80">{LABEL[s]}</span>
            </button>
            {hover === s && (
              <div
                role="tooltip"
                className={`label absolute bottom-full z-20 mb-2 w-60 border hair bg-shade/95 p-3 normal-case tracking-normal backdrop-blur ${
                  i === 3 ? "right-0" : i === 0 ? "left-0" : "left-1/2 -translate-x-1/2"
                }`}
              >
                <div className="mb-1 flex items-center justify-between uppercase tracking-[0.16em]">
                  <span>{LABEL[s]}</span>
                  <span className={down ? "text-[#e5584a]" : "text-acc"}>{down ? "● down" : "● up"}</span>
                </div>
                <div className="text-lite/70">{DETAIL[s]}</div>
                <div className="mt-2 text-lite/50">last event · {stageAt[s] ? timeAgo(stageAt[s]!) : "none yet"}</div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function PipelineStrip() {
  const offline = useRoom((s) => s.offline);
  const events = useRoom((s) => s.events);
  const last = events[events.length - 1];
  return (
    <div className="fixed inset-x-0 bottom-0 z-50 border-t hair bg-shade/85 backdrop-blur-md" role="region" aria-label="Live data pipeline">
      <div className="mx-auto flex h-12 max-w-[1500px] items-center gap-4 px-4 md:gap-8 md:px-8">
        <div className="hidden shrink-0 md:block">
          <div className="label text-lite/50">Pipeline</div>
          <div className="label text-acc">spotify-listening</div>
        </div>
        <div className="h-full min-w-0 flex-1">
          <PipelineTrack />
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span className="label hidden text-lite/45 lg:inline" title={last ? `${last.title} — ${last.artist}` : ""}>
            {offline ? "API offline · mock feed" : "simulated feed"}
          </span>
          <Link href="/pipeline" className="label border-b border-lite/30 pb-px text-lite/80 hover:text-acc">
            log →
          </Link>
        </div>
      </div>
    </div>
  );
}
