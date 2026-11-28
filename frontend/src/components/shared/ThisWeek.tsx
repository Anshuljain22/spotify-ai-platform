"use client";

import { useState } from "react";
import { Receipt } from "@/components/shared/Receipt";
import { Loading } from "@/components/shared/Skeleton";
import { Reveal } from "@/components/shared/Scene";
import { useOverview } from "@/lib/api/hooks";

const hour = (h: number) => `${String(h).padStart(2, "0")}:00`;

export function ThisWeek() {
  const { data: o } = useOverview();
  const [receipt, setReceipt] = useState(false);

  return (
    <section id="week" className="paper relative">
      <div className="mx-auto max-w-[1500px] px-4 py-24 md:px-8 md:py-36">
        {!o ? (
          <Loading paper label="reading the week…" />
        ) : (
          <>
            <div className="label mb-8 flex items-center gap-4 opacity-70">
              <span>§ 01</span>
              <span className="h-px flex-1 bg-current opacity-30" />
              <span>this week, in the margins</span>
            </div>
            <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr]">
              <Reveal>
                <div className="flex items-end gap-4">
                  <div className="display text-[clamp(7rem,26vw,24rem)] leading-[0.75]">{o.thisWeek.plays}</div>
                  <div className="serif pb-3 text-[clamp(1.6rem,3.2vw,3rem)] leading-none">
                    observed
                    <br />
                    plays
                  </div>
                </div>
                <p className="mt-10 max-w-2xl text-[clamp(1.5rem,3vw,2.6rem)] leading-[1.08] tracking-tight">
                  A {o.thisWeek.delta >= 0 ? "louder" : "quieter"} week —{" "}
                  <span className="serif">
                    {o.thisWeek.delta >= 0 ? "up" : "down"} {Math.abs(Math.round(o.thisWeek.delta * 100))}%
                  </span>{" "}
                  on the last — led by <span className="serif underline decoration-pink/30 underline-offset-8">{o.thisWeek.topArtist ?? "nobody in particular"}</span>
                  {o.thisWeek.topTrack ? <>, with “{o.thisWeek.topTrack}” on repeat.</> : "."}
                </p>
                <div className="mt-10 flex gap-2">
                  <button type="button" className="btn" onClick={() => setReceipt(true)}>Print this as a receipt</button>
                </div>
              </Reveal>
              <Reveal delay={0.12}>
                <dl className="crop border-t border-pink/30 font-mono text-[12px]">
                  {[
                    ["Minutes on the platter", `${o.thisWeek.minutes}`],
                    ["Peak hour (UTC)", hour(o.thisWeek.peakHour)],
                    ["Average completion", `${Math.round(o.thisWeek.avgCompletion * 100)}%`],
                    ["Artists met for the first time", `${o.thisWeek.newArtists}`],
                    ["All-time observed plays", o.totalPlays.toLocaleString()],
                    ["Artists in the crate", `${o.uniqueArtists}`],
                    ["Saved tracks", `${o.savedTracks}`],
                  ].map(([k, v]) => (
                    <div key={k} className="flex items-baseline justify-between gap-6 border-b border-pink/20 py-3">
                      <dt className="label opacity-70">{k}</dt>
                      <dd className="display text-3xl tracking-tight">{v}</dd>
                    </div>
                  ))}
                </dl>
                <p className="label mt-4 opacity-55">
                  “Plays” are events this pipeline observed — not Spotify&apos;s official counts.
                </p>
              </Reveal>
            </div>
          </>
        )}
      </div>
      <Receipt open={receipt} onClose={() => setReceipt(false)} />
    </section>
  );
}
