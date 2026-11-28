"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRef, useState } from "react";
import { CurveView } from "@/components/constellation/CurveView";
import { StarMap, type StarApi } from "@/components/constellation/StarMap";
import { Reveal, SceneHead } from "@/components/shared/Scene";
import { EmptyCrate, Loading } from "@/components/shared/Skeleton";
import { useArtistGraph } from "@/lib/api/hooks";
import type { ArtistGraph, GraphNode } from "@/lib/types";

type View = "stars" | "list" | "curve";
const VIEWS: { id: View; label: string }[] = [
  { id: "stars", label: "Constellation" },
  { id: "list", label: "Ranked list" },
  { id: "curve", label: "Concentration curve" },
];

function RankedList({ data, onSelect, selected }: { data: ArtistGraph; onSelect: (id: string) => void; selected: string | null }) {
  const max = data.nodes[0]?.plays || 1;
  return (
    <ol className="grid max-h-[72svh] gap-x-12 overflow-y-auto p-4 md:grid-cols-2 md:p-8" aria-label="Artists ranked by observed plays">
      {data.nodes.slice(0, 60).map((n, i) => (
        <li key={n.id} className="border-b hair">
          <button type="button" onClick={() => onSelect(n.id)} aria-pressed={selected === n.id} className={`group relative flex w-full items-baseline gap-4 py-3 text-left ${selected === n.id ? "text-acc" : ""}`}>
            <span className="label w-7 opacity-50">{String(i + 1).padStart(2, "0")}</span>
            <span className="serif min-w-0 flex-1 truncate text-2xl">{n.name}</span>
            <span className="label opacity-60">{n.plays}</span>
            <span className="absolute bottom-0 left-0 h-px bg-acc transition-all group-hover:h-[2px]" style={{ width: `${(n.plays / max) * 100}%` }} />
          </button>
        </li>
      ))}
    </ol>
  );
}

function Panel({ node, rank, onClose }: { node: GraphNode; rank: number; onClose: () => void }) {
  return (
    <motion.aside
      initial={{ opacity: 0, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 40 }}
      transition={{ type: "spring", stiffness: 200, damping: 26 }}
      className="absolute inset-x-0 bottom-0 z-20 max-h-[62%] overflow-y-auto border-t hair bg-shade/92 p-5 backdrop-blur-md md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[340px] md:border-l md:border-t-0"
      aria-label={`${node.name} details`}
    >
      <div className="flex items-start justify-between gap-4">
        <span className="label text-acc">artist #{rank}</span>
        <button type="button" onClick={onClose} className="label opacity-60 hover:opacity-100" aria-label="Close panel">close ✕</button>
      </div>
      <h3 className="serif mt-3 text-5xl leading-[0.95]">{node.name}</h3>
      <dl className="mt-6 grid grid-cols-3 gap-4 border-y hair py-4">
        <div><dt className="label opacity-50">plays</dt><dd className="display text-3xl">{node.plays}</dd></div>
        <div><dt className="label opacity-50">share</dt><dd className="display text-3xl">{(node.share * 100).toFixed(1)}%</dd></div>
        <div><dt className="label opacity-50">country</dt><dd className="display text-3xl">{node.country}</dd></div>
      </dl>
      <div className="label mt-4 opacity-50">musicbrainz · cluster</div>
      <div className="mt-1 text-lg">{node.cluster}</div>
      <div className="mt-3 flex flex-wrap gap-2">
        {node.genres.map((g) => (
          <span key={g} className="label border hair px-2 py-1">{g}</span>
        ))}
      </div>
      <div className="mt-6 flex flex-col gap-2">
        <Link href={`/booth?q=${encodeURIComponent(`Tell me about ${node.name}`)}`} className="btn bg-acc text-center text-shade">Ask the Analyst about {node.name.split(" ")[0]} →</Link>
        <Link href={`/artist/${node.id}`} className="btn text-center">Open artist page</Link>
      </div>
    </motion.aside>
  );
}

export function Constellation() {
  const { data, isLoading } = useArtistGraph();
  const [view, setView] = useState<View>("stars");
  const [selected, setSelected] = useState<string | null>(null);
  const api = useRef<StarApi | null>(null);

  const selNode = data?.nodes.find((n) => n.id === selected) ?? null;
  const rank = data && selNode ? data.nodes.indexOf(selNode) + 1 : 0;

  return (
    <section id="constellation" className="relative mx-auto max-w-[1500px] px-4 py-24 md:px-8 md:py-36">
      <SceneHead
        n="02"
        kicker="artist concentration × musicbrainz"
        aside={
          <p className="label leading-relaxed opacity-60">
            Every star is an artist. Size is share of observed plays; clusters are MusicBrainz genres. A few suns, a long tail of dust.
          </p>
        }
      >
        Your taste, <span className="serif font-normal tracking-tight">mapped</span>
        {data && (
          <span className="mt-4 block text-[0.34em] leading-tight tracking-tight text-lite/70">
            <span className="serif">{data.nodes.slice(0, 5).length} artists</span> = {Math.round(data.top5Share * 100)}% of everything you play.
          </span>
        )}
      </SceneHead>

      <Reveal>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div role="tablist" aria-label="Constellation views" className="flex flex-wrap border hair">
            {VIEWS.map((v) => (
              <button
                key={v.id}
                role="tab"
                aria-selected={view === v.id}
                onClick={() => setView(v.id)}
                className={`label px-4 py-2.5 transition-colors ${view === v.id ? "bg-acc text-shade" : "hover:bg-lite/10"}`}
              >
                {v.label}
              </button>
            ))}
          </div>
          {view === "stars" && (
            <div className="flex items-center gap-2">
              <span className="label hidden opacity-45 lg:inline">drag · ctrl+scroll · pinch</span>
              <button className="btn" onClick={() => api.current?.zoomBy(1.6)} aria-label="Zoom in">+</button>
              <button className="btn" onClick={() => api.current?.zoomBy(1 / 1.6)} aria-label="Zoom out">−</button>
              <button className="btn" onClick={() => api.current?.reset()}>Reset</button>
              <button className="btn" onClick={() => api.current?.snapshot()}>Snapshot PNG</button>
            </div>
          )}
        </div>

        <div className="crop relative min-h-[540px] overflow-hidden border hair bg-black/25" style={view === "stars" ? { height: "74svh" } : undefined}>
          {isLoading || !data ? (
            <Loading label="mapping the sky…" />
          ) : data.nodes.length === 0 ? (
            <EmptyCrate title="No stars yet." note="Play something and the first artist appears." />
          ) : view === "stars" ? (
            <>
              <StarMap data={data} selectedId={selected} onSelect={setSelected} apiRef={api} />
              <AnimatePresence>{selNode && <Panel node={selNode} rank={rank} onClose={() => setSelected(null)} />}</AnimatePresence>
              <div className="label pointer-events-none absolute bottom-3 left-4 opacity-40">{data.nodes.length} artists · {data.totalPlays.toLocaleString()} observed plays</div>
            </>
          ) : view === "list" ? (
            <RankedList data={data} selected={selected} onSelect={(id) => setSelected(id)} />
          ) : (
            <div className="p-4 md:p-10"><CurveView data={data} /></div>
          )}
          {view === "list" && selNode && (
            <AnimatePresence><Panel node={selNode} rank={rank} onClose={() => setSelected(null)} /></AnimatePresence>
          )}
        </div>
        {data && (
          <details className="label mt-4 opacity-70">
            <summary className="cursor-pointer">Data table: top 20 artists</summary>
            <table className="mt-3 w-full text-left">
              <thead><tr><th>Rank</th><th>Artist</th><th>Observed plays</th><th>Share</th><th>Cluster</th></tr></thead>
              <tbody>
                {data.nodes.slice(0, 20).map((n, i) => (
                  <tr key={n.id}><td>{i + 1}</td><td>{n.name}</td><td>{n.plays}</td><td>{(n.share * 100).toFixed(1)}%</td><td>{n.cluster}</td></tr>
                ))}
              </tbody>
            </table>
          </details>
        )}
      </Reveal>
    </section>
  );
}
