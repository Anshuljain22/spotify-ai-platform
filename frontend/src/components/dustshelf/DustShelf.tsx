"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { Reveal, SceneHead } from "@/components/shared/Scene";
import { EmptyCrate, Loading } from "@/components/shared/Skeleton";
import { useSaved } from "@/lib/api/hooks";
import { coverUrl } from "@/lib/cover";
import type { SavedTrack } from "@/lib/types";

const daysAgo = (ms: number) => Math.max(1, Math.round((Date.now() - ms) / 86400000));

export function DustShelf() {
  const { data, isLoading } = useSaved();
  const [open, setOpen] = useState<SavedTrack | null>(null);
  const maxPlays = Math.max(1, ...(data?.tracks ?? []).map((t) => t.plays));

  return (
    <section id="shelf" className="relative overflow-hidden border-t hair">
      <div className="mx-auto max-w-[1500px] px-4 py-24 md:px-8 md:py-36">
        <SceneHead n="04" kicker="saved vs listened" aside={<p className="label leading-relaxed opacity-60">Worn sleeves glow at the front. Saved-and-forgotten ones gather dust at the back. Hover to blow the dust off.</p>}>
          The <span className="serif font-normal tracking-tight">dust</span> shelf
        </SceneHead>

        {isLoading || !data ? (
          <Loading label="dusting the crate…" />
        ) : data.tracks.length === 0 ? (
          <EmptyCrate title="Empty crate." note="No saved tracks to judge." />
        ) : (
          <>
            <Reveal className="mb-12 flex flex-wrap items-end gap-x-10 gap-y-4">
              <div className="display text-[clamp(6rem,20vw,18rem)] leading-[0.78]">
                {Math.round(data.dustLevel * 100)}
                <span className="serif text-[0.4em] font-normal">% dust</span>
              </div>
              <p className="max-w-sm pb-3 text-xl leading-snug text-lite/75">
                {data.dustCount} of your {data.savedCount} saved tracks have never turned up in the listening events. Saving is a promise; listening is a habit.
              </p>
            </Reveal>

            <div className="hide-scroll -mx-4 overflow-x-auto px-4 pb-10 pt-16 md:-mx-8 md:px-8" style={{ perspective: 1100 }} tabIndex={0} aria-label="Shelf of saved tracks, most worn first. Scroll horizontally.">
              <div className="flex w-max items-end pr-24">
                {data.tracks.map((t, i) => {
                  const wear = t.plays > 0 ? Math.min(1, t.plays / Math.min(maxPlays, 10)) : 0;
                  const dust = t.plays === 0 ? 1 : Math.max(0, 1 - t.plays / 4);
                  const px = 150 + wear * 60;
                  const style = {
                    width: px,
                    marginLeft: i === 0 ? 0 : -px * 0.58,
                    zIndex: data.tracks.length - i,
                    "--dust": dust,
                    "--lift": `${-dust * 36}px`,
                    "--sc": 1 - dust * 0.2,
                    "--glow": wear,
                  } as CSSProperties;
                  return (
                    <button key={t.id} type="button" className="sleeve group relative shrink-0 text-left" style={style} onClick={() => setOpen(t)} aria-label={`${t.title} by ${t.artist}, ${t.plays} observed plays`}>
                      <div className="sleeve-art relative aspect-square overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={coverUrl(t.seed)} alt="" className="h-full w-full object-cover" draggable={false} />
                        <div className="sleeve-dust absolute inset-0" />
                      </div>
                      <div className="sleeve-cap label mt-2 w-[150px] truncate opacity-0 transition-opacity group-hover:opacity-100">{t.title}</div>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="label flex items-center gap-4 opacity-55">
              <span>worn · front</span>
              <span className="h-px flex-1 bg-current opacity-40" />
              <span>forgotten · back</span>
            </div>

            {open && (
              <div className="crop mt-10 flex flex-col gap-6 border hair bg-black/20 p-6 sm:flex-row sm:items-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={coverUrl(open.seed)} alt="" className="h-36 w-36 object-cover shadow-xl" />
                <div className="flex-1">
                  <div className="label text-acc">{open.plays === 0 ? "never observed" : `${open.plays} observed plays`}</div>
                  <div className="serif mt-1 text-4xl leading-none">{open.title}</div>
                  <div className="mt-2 text-lg text-lite/70">{open.artist}</div>
                  <div className="label mt-3 opacity-55">saved {daysAgo(open.savedAt)} days ago{open.lastPlayedAt ? ` · last heard ${daysAgo(open.lastPlayedAt)}d ago` : " · still shrink-wrapped"}</div>
                </div>
                <div className="flex gap-2">
                  <Link href={`/artist/${open.artistId}`} className="btn">Artist page</Link>
                  <button type="button" className="btn" onClick={() => setOpen(null)}>Close</button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
