"use client";

import { arc } from "d3";
import { useEffect, useMemo, useRef, useState } from "react";
import { Reveal, SceneHead } from "@/components/shared/Scene";
import { EmptyCrate, Loading } from "@/components/shared/Skeleton";
import { useHourly } from "@/lib/api/hooks";
import type { HourlyMatrix } from "@/lib/types";

const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;
const fmtDay = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

function useTween(target: number[][]) {
  const [v, setV] = useState(target);
  const cur = useRef(target);
  useEffect(() => {
    const from = cur.current;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 650);
      const e = 1 - Math.pow(1 - p, 3);
      const next = target.map((row, i) => row.map((x, j) => (from[i]?.[j] ?? 0) + (x - (from[i]?.[j] ?? 0)) * e));
      cur.current = next;
      setV(next);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return v;
}

const R0 = 74;
const RW = 27;
const GAP = 3.5;
const segment = arc<{ i: number; h: number }>()
  .innerRadius((d) => R0 + d.i * (RW + GAP))
  .outerRadius((d) => R0 + d.i * (RW + GAP) + RW)
  .startAngle((d) => (d.h / 24) * Math.PI * 2)
  .endAngle((d) => ((d.h + 1) / 24) * Math.PI * 2)
  .padAngle(0.012)
  .cornerRadius(2);

function Dial({ matrix, max, hot, setHot }: { matrix: number[][]; max: number; hot: { wd: number; h: number } | null; setHot: (h: { wd: number; h: number } | null) => void }) {
  const nowH = new Date().getUTCHours() + new Date().getUTCMinutes() / 60;
  const ang = (nowH / 24) * Math.PI * 2 - Math.PI / 2;
  const outer = R0 + 7 * (RW + GAP);
  return (
    <svg viewBox="-330 -330 660 660" className="mx-auto w-full max-w-[640px]" role="img" aria-label="24-hour listening dial. Rings are weekdays, segments are hours. Data table below.">
      <circle r={outer + 18} fill="#0a0806" stroke="var(--c-light)" strokeOpacity=".18" />
      <circle r={R0 - 8} fill="none" stroke="var(--c-light)" strokeOpacity=".15" />
      {matrix.map((row, i) =>
        row.map((v, h) => {
          const t = max ? v / max : 0;
          const isHot = hot?.wd === i && hot.h === h;
          return (
            <path
              key={`${i}-${h}`}
              d={segment({ i, h }) ?? ""}
              fill="var(--c-accent)"
              fillOpacity={0.07 + 0.93 * Math.pow(t, 0.75)}
              stroke={isHot ? "var(--c-light)" : "none"}
              strokeWidth="1.5"
              onMouseEnter={() => setHot({ wd: i, h })}
              onMouseLeave={() => setHot(null)}
            />
          );
        }),
      )}
      {[0, 6, 12, 18].map((h) => {
        const a = (h / 24) * Math.PI * 2 - Math.PI / 2;
        return (
          <text key={h} x={Math.cos(a) * (outer + 34)} y={Math.sin(a) * (outer + 34) + 4} textAnchor="middle" fill="var(--c-light)" fillOpacity=".55" fontSize="11" className="label">
            {hh(h)}
          </text>
        );
      })}
      {WD.map((d, i) => (
        <text key={d} x="0" y={-(R0 + i * (RW + GAP) + RW / 2) + 3} textAnchor="middle" fill="var(--c-light)" fillOpacity=".0" fontSize="8" className="label">
          {d}
        </text>
      ))}
      <line x1="0" y1="0" x2={Math.cos(ang) * (outer + 10)} y2={Math.sin(ang) * (outer + 10)} stroke="var(--c-light)" strokeOpacity=".5" strokeDasharray="2 4" />
      <circle r="4" fill="var(--c-accent)" />
      <g textAnchor="middle" fill="var(--c-light)">
        {hot ? (
          <>
            <text y="-6" fontSize="26" className="display">{WD[hot.wd]} {hh(hot.h)}</text>
            <text y="16" fontSize="12" className="label" fillOpacity=".7">{Math.round(matrix[hot.wd][hot.h])} plays</text>
          </>
        ) : (
          <text y="-34" fontSize="9" className="label" fillOpacity=".4">inner Mon → outer Sun</text>
        )}
      </g>
    </svg>
  );
}

function Wave({ data, weekStart }: { data: HourlyMatrix["daily"]; weekStart: number }) {
  const [hov, setHov] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.minutes));
  const W = 1200;
  const H = 280;
  const bw = W / data.length;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Daily listening volume as a waveform over the last 60 days">
        <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="var(--c-light)" strokeOpacity=".2" />
        {data.map((d, i) => {
          const a = Math.max(3, (d.minutes / max) * (H / 2 - 12));
          const inWeek = d.day >= weekStart && d.day < weekStart + 7 * 86400000;
          return (
            <g key={d.day} onMouseEnter={() => setHov(i)} onMouseLeave={() => setHov(null)}>
              <rect x={i * bw + 3} y={H / 2 - a} width={bw - 6} height={a * 2} rx={(bw - 6) / 2} fill="var(--c-accent)" fillOpacity={hov === i ? 1 : inWeek ? 0.95 : 0.4} />
              <rect x={i * bw} y="0" width={bw} height={H} fill="transparent" />
            </g>
          );
        })}
      </svg>
      <div className="label mt-2 flex justify-between opacity-60">
        <span>{fmtDay(data[0].day)}</span>
        <span>{hov !== null ? `${fmtDay(data[hov].day)} — ${data[hov].plays} plays · ${data[hov].minutes} min` : "hover a day · bright bars = selected week"}</span>
        <span>{fmtDay(data[data.length - 1].day)}</span>
      </div>
    </div>
  );
}

export function ListeningClock() {
  const { data, isLoading } = useHourly();
  const [week, setWeek] = useState<number | null>(null);
  const [view, setView] = useState<"dial" | "wave">("dial");
  const [auto, setAuto] = useState(false);
  const [hot, setHot] = useState<{ wd: number; h: number } | null>(null);

  const last = (data?.weeks.length ?? 1) - 1;
  const idx = week ?? last;
  useEffect(() => {
    if (!auto || !data) return;
    const id = setInterval(() => setWeek((w) => (((w ?? last) + 1) % data.weeks.length)), 1100);
    return () => clearInterval(id);
  }, [auto, data, last]);

  const target = useMemo(() => data?.weeks[idx]?.matrix ?? Array.from({ length: 7 }, () => Array<number>(24).fill(0)), [data, idx]);
  const matrix = useTween(target);
  const max = useMemo(() => Math.max(1, ...(data?.weeks ?? []).flatMap((w) => w.matrix.flat())), [data]);
  const wk = data?.weeks[idx];
  const wkMax = Math.max(1, ...(data?.weeks ?? []).map((w) => w.total));
  const empty = data && data.weeks.every((w) => w.total === 0);

  return (
    <section id="clock" className="relative border-t hair">
      <div className="mx-auto max-w-[1500px] px-4 py-24 md:px-8 md:py-36">
        <SceneHead
          n="03"
          kicker="listening patterns × trends"
          aside={<p className="label leading-relaxed opacity-60">Rings are weekdays, segments are hours (UTC). Scrub the weeks below and the record re-presses itself.</p>}
        >
          The <span className="serif font-normal tracking-tight">listening</span> clock
        </SceneHead>

        {isLoading || !data ? (
          <Loading label="winding the clock…" />
        ) : empty ? (
          <EmptyCrate title="Silent week." note="No plays in the last 12 weeks." />
        ) : (
          <Reveal>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div className="flex border hair" role="tablist" aria-label="Clock views">
                {(["dial", "wave"] as const).map((v) => (
                  <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)} className={`label px-4 py-2.5 ${view === v ? "bg-acc text-shade" : "hover:bg-lite/10"}`}>
                    {v === "dial" ? "Dial" : "Waveform"}
                  </button>
                ))}
              </div>
              <div className="label opacity-70">
                peak slot · <span className="text-acc">{WD[data.peak.weekday]} {hh(data.peak.hour)}</span> · {data.peak.plays} plays
              </div>
            </div>

            <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
              {view === "dial" ? <Dial matrix={matrix} max={max} hot={hot} setHot={setHot} /> : <div className="lg:col-span-2"><Wave data={data.daily} weekStart={wk?.start ?? 0} /></div>}
              {view === "dial" && (
                <div>
                  <div className="label opacity-60">week of</div>
                  <div className="display text-[clamp(3rem,7vw,6rem)]">{wk ? fmtDay(wk.start) : ""}</div>
                  <div className="serif text-3xl text-acc">{wk?.total ?? 0} observed plays</div>
                  <p className="mt-6 max-w-sm text-lg leading-snug text-lite/75">
                    The brightest wedge is when the record shop is busiest. Dark rings are the hours you let the needle rest.
                  </p>
                </div>
              )}
            </div>

            <div className="mt-12 border-t hair pt-6">
              <div className="flex items-center gap-4">
                <button type="button" className="btn" onClick={() => setAuto((a) => !a)} aria-pressed={auto}>{auto ? "Stop" : "Play weeks"}</button>
                <input
                  type="range"
                  min={0}
                  max={data.weeks.length - 1}
                  value={idx}
                  onChange={(e) => {
                    setAuto(false);
                    setWeek(Number(e.target.value));
                  }}
                  className="h-1 flex-1 cursor-pointer accent-[var(--c-accent)]"
                  aria-label="Select week"
                  aria-valuetext={wk ? `Week of ${fmtDay(wk.start)}, ${wk.total} plays` : ""}
                />
              </div>
              <div className="mt-4 flex h-14 items-end gap-1">
                {data.weeks.map((w, i) => (
                  <button key={w.start} type="button" onClick={() => (setAuto(false), setWeek(i))} aria-label={`Week of ${fmtDay(w.start)}: ${w.total} plays`} className="group flex h-full flex-1 items-end">
                    <span className={`w-full transition-all ${i === idx ? "bg-acc" : "bg-lite/25 group-hover:bg-lite/60"}`} style={{ height: `${Math.max(6, (w.total / wkMax) * 100)}%` }} />
                  </button>
                ))}
              </div>
            </div>

            <details className="label mt-6 opacity-70">
              <summary className="cursor-pointer">Data table: selected week by weekday</summary>
              <table className="mt-3 w-full text-left">
                <thead><tr><th>Day</th><th>Plays</th><th>Busiest hour</th></tr></thead>
                <tbody>
                  {(wk?.matrix ?? []).map((row, i) => (
                    <tr key={i}><td>{WD[i]}</td><td>{row.reduce((a, b) => a + b, 0)}</td><td>{hh(row.indexOf(Math.max(...row)))}</td></tr>
                  ))}
                </tbody>
              </table>
            </details>
          </Reveal>
        )}
      </div>
    </section>
  );
}
