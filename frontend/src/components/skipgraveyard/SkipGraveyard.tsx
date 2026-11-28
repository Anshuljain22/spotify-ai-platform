"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { Reveal } from "@/components/shared/Scene";
import { EmptyCrate, Loading } from "@/components/shared/Skeleton";
import { useCompletion } from "@/lib/api/hooks";
import type { CompletionTrack } from "@/lib/types";

type Sort = "abandoned" | "finished" | "played";

// A record with a wedge missing in proportion to how much of the track was skipped.
function Disc({ completion, size, hue }: { completion: number; size: number; hue: number }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const c = Math.min(1, Math.max(0.04, completion));
  const R = 50;
  const a = (1 - c) * Math.PI * 2; // missing angle
  const start = -Math.PI / 2 + a;
  const end = -Math.PI / 2 + Math.PI * 2;
  const p = (ang: number) => `${(50 + R * Math.cos(ang)).toFixed(2)} ${(50 + R * Math.sin(ang)).toFixed(2)}`;
  const d = c >= 0.995 ? "" : `M50 50 L${p(start)} A${R} ${R} 0 ${c > 0.5 ? 1 : 0} 1 ${p(end)} Z`;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden className="overflow-visible">
      <circle cx="50" cy="50" r={R} fill="none" stroke="#1b140d" strokeOpacity=".22" strokeDasharray="1.5 2.5" strokeWidth=".6" />
      <clipPath id={id}>{d ? <path d={d} /> : <circle cx="50" cy="50" r={R} />}</clipPath>
      <g clipPath={`url(#${id})`}>
        <circle cx="50" cy="50" r={R} fill="#14100b" />
        {[44, 39, 34, 29].map((r) => (
          <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="#fff" strokeOpacity=".09" strokeWidth=".6" />
        ))}
        <circle cx="50" cy="50" r="17" fill={`hsl(${hue} 62% 52%)`} />
        <circle cx="50" cy="50" r="2.4" fill="#eee4cf" />
      </g>
    </svg>
  );
}

export function SkipGraveyard() {
  const { data, isLoading } = useCompletion();
  const [sort, setSort] = useState<Sort>("abandoned");
  const [hov, setHov] = useState<CompletionTrack | null>(null);

  const list = useMemo(() => {
    if (!data) return [];
    const t = [...data.tracks];
    if (sort === "abandoned") t.sort((a, b) => a.avgCompletion - b.avgCompletion);
    if (sort === "finished") t.sort((a, b) => b.avgCompletion - a.avgCompletion || b.plays - a.plays);
    if (sort === "played") t.sort((a, b) => b.plays - a.plays);
    return t.slice(0, 30);
  }, [data, sort]);

  return (
    <section id="graveyard" className="paper relative">
      <div className="mx-auto max-w-[1500px] px-4 py-24 md:px-8 md:py-36">
        <div className="label mb-6 flex items-center gap-4 opacity-70">
          <span>§ 05</span>
          <span className="h-px flex-1 bg-current opacity-30" />
          <span>completion behaviour</span>
        </div>
        <h2 className="display max-w-5xl text-[clamp(2.8rem,8vw,7.5rem)]">
          {sort === "finished" ? (
            <>These you <span className="serif font-normal tracking-tight">never left.</span></>
          ) : (
            <>You gave up on these in <span className="serif font-normal tracking-tight">under 30 seconds.</span></>
          )}
        </h2>

        {isLoading || !data ? (
          <Loading paper label="digging up the discs…" />
        ) : data.tracks.length === 0 ? (
          <EmptyCrate title="No graves." note="Nothing skipped, nothing buried." />
        ) : (
          <Reveal>
            <div className="mt-10 flex flex-wrap items-end justify-between gap-6">
              <p className="max-w-md text-lg leading-snug">
                <span className="display text-5xl">{data.quickDropTotal}</span> plays ended inside half a minute — {(data.quickDropShare * 100).toFixed(1)}% of everything observed. A missing slice is the part of the song that never got played.
              </p>
              <div role="tablist" aria-label="Sort discs" className="flex border border-pink/40">
                {([["abandoned", "Most abandoned"], ["finished", "Always finished"], ["played", "Most played"]] as const).map(([k, l]) => (
                  <button key={k} role="tab" aria-selected={sort === k} onClick={() => setSort(k)} className={`label px-4 py-2.5 ${sort === k ? "bg-pink text-paper" : "hover:bg-pink/10"}`}>
                    {l}
                  </button>
                ))}
              </div>
            </div>

            <ul className="mt-14 flex flex-wrap gap-x-9 gap-y-12" aria-label="Tracks by completion">
              {list.map((t, i) => {
                const size = 78 + Math.min(1, t.plays / 14) * 52;
                return (
                  <li key={t.id} style={{ marginTop: (i % 4) * 14 }} className="w-[132px]">
                    <Link
                      href={`/artist/${t.artistId}`}
                      className="group block"
                      onMouseEnter={() => setHov(t)}
                      onMouseLeave={() => setHov(null)}
                      onFocus={() => setHov(t)}
                      onBlur={() => setHov(null)}
                      aria-label={`${t.title} by ${t.artist}: ${Math.round(t.avgCompletion * 100)}% completion over ${t.plays} plays`}
                    >
                      <div className="grid h-[132px] place-items-center transition-transform duration-500 group-hover:rotate-[24deg]">
                        <Disc completion={t.avgCompletion} size={size} hue={t.seed % 360} />
                      </div>
                      <div className="serif mt-1 truncate text-lg leading-tight">{t.title}</div>
                      <div className="label opacity-60">{Math.round(t.avgCompletion * 100)}% · {t.plays}×</div>
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div className="label mt-12 min-h-[2.5rem] border-t border-pink/25 pt-4 opacity-70" aria-live="polite">
              {hov ? `“${hov.title}” — ${hov.artist} · average ${Math.round(hov.avgCompletion * 100)}% played · ${hov.quickDrops} quick drops in ${hov.plays} plays` : "Hover a disc. Disc size = observed plays. Slice = skipped portion."}
            </div>
            <details className="label mt-4 opacity-70">
              <summary className="cursor-pointer">Data table</summary>
              <table className="mt-3 w-full text-left">
                <thead><tr><th>Track</th><th>Artist</th><th>Plays</th><th>Avg completion</th><th>Quick drops</th></tr></thead>
                <tbody>
                  {list.map((t) => (
                    <tr key={t.id}><td>{t.title}</td><td>{t.artist}</td><td>{t.plays}</td><td>{Math.round(t.avgCompletion * 100)}%</td><td>{t.quickDrops}</td></tr>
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
