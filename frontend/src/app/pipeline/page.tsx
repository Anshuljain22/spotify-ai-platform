"use client";

import { PipelineTrack } from "@/components/pipeline/PipelineStrip";
import { Loading } from "@/components/shared/Skeleton";
import { timeAgo } from "@/hooks/room";
import { usePipelineHealth } from "@/lib/api/hooks";
import { useRoom } from "@/lib/store";
import { STAGES, type Stage } from "@/lib/types";

const time = (ts: number) => new Date(ts).toISOString().slice(11, 19);

function Reel({ stopped }: { stopped: boolean }) {
  return (
    <svg viewBox="0 0 100 100" className={`h-28 w-28 ${stopped ? "" : "[animation:reel_3s_linear_infinite]"}`} aria-hidden>
      <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeOpacity=".5" strokeWidth="2" />
      <circle cx="50" cy="50" r="12" fill="var(--c-accent)" fillOpacity={stopped ? 0.3 : 1} />
      {[0, 120, 240].map((r) => (
        <path key={r} d="M50 38 L50 12" stroke="currentColor" strokeOpacity=".6" strokeWidth="9" strokeLinecap="round" transform={`rotate(${r} 50 50)`} />
      ))}
    </svg>
  );
}

export default function PipelinePage() {
  const { data: health, isLoading } = usePipelineHealth();
  const events = useRoom((s) => s.events);
  const severed = useRoom((s) => s.severed);
  const setSevered = useRoom((s) => s.setSevered);
  const offline = useRoom((s) => s.offline);
  const rows = [...events].reverse().slice(0, 40);

  return (
    <div className="mx-auto max-w-[1300px] px-4 pb-24 pt-28 md:px-8">
      <div className="label flex items-center gap-4 opacity-70">
        <span>/pipeline</span>
        <span className="h-px flex-1 bg-current opacity-30" />
        <span>nerd view</span>
      </div>
      <h1 className="display mt-4 text-[clamp(3rem,10vw,9rem)]">
        The <span className="serif font-normal tracking-tight">wiring</span>
      </h1>
      <p className="mt-4 max-w-2xl text-lg text-lite/70">
        The poller only emits when the track <em className="serif">changes</em>, so a long song is one event, not three hundred. Each event hops Spotify → Kafka → Spark → Iceberg; the glowing packet below is that hop in real time.
      </p>

      <div className="crop mt-12 border hair bg-black/20 px-6 py-6 md:px-12">
        <PipelineTrack tall />
        <div className="label mt-2 flex justify-between opacity-50">
          <span>{offline ? "api offline — mock feed" : "simulated feed — same contract as the live poller"}</span>
          <span>topic · {health?.topic ?? "spotify-listening"}</span>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <span className="label mr-2 opacity-60">cut the tape at</span>
        {STAGES.slice(1).map((s) => (
          <button key={s} type="button" aria-pressed={severed === s} className={`btn ${severed === s ? "bg-acc text-shade" : ""}`} onClick={() => setSevered(severed === s ? null : (s as Stage))}>
            {s}
          </button>
        ))}
        {severed && <button type="button" className="btn" onClick={() => setSevered(null)}>Splice</button>}
      </div>

      {severed && (
        <div className="mt-8 flex items-center gap-8 border border-[#e5584a]/60 p-6" role="alert">
          <Reel stopped />
          <div>
            <div className="serif text-4xl">Tape stopped.</div>
            <div className="label mt-1 opacity-70">{severed} is unreachable. Track changes still reach Spotify&apos;s side, but nothing downstream hears them until the line is spliced.</div>
          </div>
          <Reel stopped />
        </div>
      )}

      <div className="mt-14 grid gap-px border hair bg-lite/10 md:grid-cols-4">
        {isLoading || !health ? (
          <div className="bg-shade md:col-span-4"><Loading label="checking the reels…" /></div>
        ) : (
          health.nodes.map((n, i) => {
            const down = !!severed && i >= STAGES.indexOf(severed);
            return (
              <div key={n.id} className="bg-shade p-5">
                <div className="label flex justify-between">
                  <span>{n.label}</span>
                  <span className={down ? "text-[#e5584a]" : "text-acc"}>● {down ? "down" : n.status}</span>
                </div>
                <div className="mt-3 text-sm text-lite/65">{n.detail}</div>
                <div className="label mt-3 opacity-50">last event · {n.lastEventAt ? timeAgo(n.lastEventAt) : "none yet"}</div>
              </div>
            );
          })
        )}
      </div>
      {health && <div className="label mt-3 opacity-50">{health.eventsToday} events landed in Iceberg today</div>}

      <h2 className="label mb-3 mt-16 opacity-60">event log · newest first</h2>
      <div className="overflow-x-auto border hair">
        <table className="label w-full min-w-[720px] text-left normal-case tracking-normal">
          <thead className="border-b hair uppercase tracking-[0.16em] opacity-60">
            <tr><th className="p-3">time (utc)</th><th>stage</th><th>topic</th><th>part</th><th>offset</th><th>track</th></tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6} className="p-6 opacity-50">No events yet. Cue the next track on the home page and watch this fill up.</td></tr>}
            {rows.map((e) => (
              <tr key={`${e.id}-${e.stage}`} className="border-b hair last:border-0">
                <td className="p-3 tabular-nums">{time(e.ts)}</td>
                <td className="text-acc">{e.stage}</td>
                <td>{e.topic}</td>
                <td>{e.partition}</td>
                <td className="tabular-nums">{e.offset}</td>
                <td className="max-w-[260px] truncate">{e.title} — {e.artist}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
