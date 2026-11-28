"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { EmptyCrate, Loading } from "@/components/shared/Skeleton";
import { useArtist } from "@/lib/api/hooks";
import { coverUrl } from "@/lib/cover";

const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;
const date = (ms: number | null) => (ms ? new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "—");

export default function ArtistPage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading } = useArtist(id);

  if (isLoading) return <div className="pt-40"><Loading label="pulling the sleeve…" /></div>;
  if (!data) return <div className="pt-40"><EmptyCrate title="No such artist." note={`Nothing filed under ${id}.`} /></div>;

  const maxH = Math.max(1, ...data.hours);
  const peak = data.hours.indexOf(Math.max(...data.hours));
  const a = data.artist;

  return (
    <div className="mx-auto max-w-[1300px] px-4 pb-24 pt-28 md:px-8">
      <Link href="/#constellation" className="label opacity-60 hover:text-acc">← back to the constellation</Link>
      <div className="label mt-10 flex items-center gap-4 text-acc">
        <span>artist #{data.rank} of {data.totalArtists}</span>
        <span className="h-px flex-1 bg-current opacity-30" />
        <span>{a.cluster}</span>
      </div>
      <h1 className="display mt-4 text-[clamp(3.5rem,12vw,11rem)]">{a.name}</h1>

      <dl className="mt-12 grid grid-cols-2 gap-px border hair bg-lite/10 md:grid-cols-4">
        {[
          ["observed plays", String(data.plays)],
          ["share of listening", `${(data.share * 100).toFixed(1)}%`],
          ["avg completion", `${Math.round(data.avgCompletion * 100)}%`],
          ["peak hour (UTC)", data.plays ? hh(peak) : "—"],
        ].map(([k, v]) => (
          <div key={k} className="bg-shade p-5">
            <dt className="label opacity-55">{k}</dt>
            <dd className="display mt-1 text-5xl">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-16 grid gap-14 lg:grid-cols-[1.2fr_1fr]">
        <section aria-labelledby="tracks-h">
          <h2 id="tracks-h" className="label mb-4 opacity-60">tracks · by observed plays</h2>
          <ul>
            {data.tracks.map((t) => (
              <li key={t.id} className="flex items-center gap-4 border-b hair py-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={coverUrl(t.seed)} alt="" className="h-12 w-12 object-cover" />
                <div className="min-w-0 flex-1">
                  <div className="serif truncate text-2xl leading-none">{t.title}</div>
                  <div className="label mt-1 opacity-50">{t.album}</div>
                </div>
                <div className="w-24 text-right">
                  <div className="label">{t.plays}×</div>
                  <div className="mt-1 h-[3px] bg-lite/10"><div className="h-full bg-acc" style={{ width: `${Math.round(t.avgCompletion * 100)}%` }} /></div>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <div className="space-y-12">
          <section>
            <h2 className="label mb-4 opacity-60">when you play them · utc</h2>
            <svg viewBox="0 0 240 80" className="w-full" role="img" aria-label="Plays by hour of day">
              {data.hours.map((v, h) => (
                <g key={h}>
                  <rect x={h * 10 + 1} y={68 - (v / maxH) * 64} width="8" height={Math.max(1, (v / maxH) * 64)} fill="var(--c-accent)" fillOpacity={0.3 + (v / maxH) * 0.7} />
                  {h % 6 === 0 && <text x={h * 10 + 5} y="78" textAnchor="middle" fontSize="5" fill="var(--c-light)" fillOpacity=".5" className="label">{String(h).padStart(2, "0")}</text>}
                </g>
              ))}
            </svg>
            <div className="label mt-3 opacity-55">first heard {date(data.firstPlayAt)} · last heard {date(data.lastPlayAt)}</div>
          </section>

          <section className="crop border hair p-5">
            <h2 className="label mb-3 text-acc">musicbrainz</h2>
            <div className="grid grid-cols-2 gap-4">
              <div><div className="label opacity-50">country</div><div className="display text-4xl">{a.country}</div></div>
              <div><div className="label opacity-50">genres</div><div className="mt-1 flex flex-wrap gap-2">{a.genres.map((g) => <span key={g} className="label border hair px-2 py-1">{g}</span>)}</div></div>
            </div>
            <p className="label mt-4 opacity-45">External metadata, kept separate from your observed listening.</p>
          </section>

          {data.neighbours.length > 0 && (
            <section>
              <h2 className="label mb-3 opacity-60">same cluster</h2>
              <ul className="flex flex-wrap gap-2">
                {data.neighbours.map((n) => (
                  <li key={n.id}><Link href={`/artist/${n.id}`} className="btn normal-case tracking-normal">{n.name}</Link></li>
                ))}
              </ul>
            </section>
          )}

          <Link href={`/booth?q=${encodeURIComponent(`Tell me about ${a.name}`)}`} className="btn inline-block bg-acc text-shade">Ask the Analyst about {a.name} →</Link>
        </div>
      </div>
    </div>
  );
}
