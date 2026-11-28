import { artistDetail, artistGraph, completionTracks, hourlyMatrix, overview, savedVsListened } from "@/lib/analytics/compute";
import type { AnalystEvent, AnalystResult, Dataset } from "@/lib/types";

// A deterministic "analyst": routes a question to analytics tools, then narrates the result.
// It mirrors the shape the LangGraph agent returns (answer + insights + metrics + tool calls),
// so the Booth UI works identically against the real FastAPI agent or this local one.

const CAVEAT = "Counts are observed plays captured by the pipeline, not official Spotify play counts.";
const pct = (x: number, d = 0) => `${(x * 100).toFixed(d)}%`;
const hourLabel = (h: number) => `${String(h).padStart(2, "0")}:00`;
const WD = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

type Step = { name: string; args: string; summary: string };
type Plan = { steps: Step[]; result: AnalystResult };

export function plan(question: string, ds: Dataset, now: number): Plan {
  const q = question.toLowerCase();
  const g = artistGraph(ds);
  const named = [...ds.artists].sort((a, b) => b.name.length - a.name.length).find((a) => q.includes(a.name.toLowerCase()));
  const top = g.nodes[0];

  if (named || /(top artist|favou?rite|dominant|dominate|who do i|most listened)/.test(q)) {
    const artist = named ?? ds.artists.find((a) => a.id === top.id)!;
    const d = artistDetail(ds, artist.id)!;
    const next = g.nodes.find((n) => n.id !== artist.id && n.plays <= d.plays) ?? g.nodes[1];
    const peak = d.hours.indexOf(Math.max(...d.hours));
    return {
      steps: [
        { name: "get_top_artists", args: "limit=10", summary: `${g.nodes[0].name} leads with ${g.nodes[0].plays} observed plays` },
        { name: "get_artist_analytics", args: `artist_id=${artist.id}`, summary: `${d.plays} plays across ${d.tracks.filter((t) => t.plays).length} tracks` },
        { name: "musicbrainz_enrich", args: `name="${artist.name}"`, summary: `${artist.country} · ${artist.genres.join(", ")}` },
      ],
      result: {
        answer: `${artist.name} accounts for ${pct(d.share, 1)} of everything the pipeline has observed — ${d.plays} plays, ranked #${d.rank} of ${d.totalArtists} artists. ${
          d.rank === 1 && next ? `The runner-up, ${next.name}, sits at ${pct(next.share, 1)}. ` : ""
        }Listening skews toward ${hourLabel(peak)}, and tracks are finished ${pct(d.avgCompletion)} of the way through on average.`,
        insights: [
          `${artist.name} is filed under ${artist.genres.join(" / ")} (${artist.country}, via MusicBrainz).`,
          `Top 5 artists together hold ${pct(g.top5Share)} of observed plays.`,
          d.avgCompletion > 0.8 ? "Plays are mostly completed — this is deliberate listening, not autoplay." : "Completion is middling — a lot of this is shuffle-adjacent.",
        ],
        metrics: [
          { label: "observed plays", value: String(d.plays) },
          { label: "share", value: pct(d.share, 1), note: `rank #${d.rank}` },
          { label: "avg completion", value: pct(d.avgCompletion) },
          { label: "peak hour", value: hourLabel(peak), note: "UTC" },
        ],
        visual: {
          kind: "bars",
          title: "share of observed plays — top 8",
          rows: g.nodes.slice(0, 8).map((n) => ({ label: n.name, value: n.share, display: pct(n.share, 1) })),
        },
        focusArtistId: artist.id,
        caveat: CAVEAT,
      },
    };
  }

  if (/(concentrat|diverse|variety|how much.*top|spread|loyal)/.test(q)) {
    const half = g.curve.findIndex((c) => c.cum >= 0.5) + 1;
    return {
      steps: [{ name: "get_listening_concentration", args: "window=all", summary: `top 5 = ${pct(g.top5Share)}` }],
      result: {
        answer: `${g.nodes.slice(0, 5).length} artists account for ${pct(g.top5Share)} of your listening. It takes ${half} artists to reach half of all observed plays, while the other ${g.nodes.filter((n) => n.plays > 0).length - half} share the rest.`,
        insights: [
          `Top 10 artists: ${pct(g.top10Share)}.`,
          `${g.nodes.filter((n) => n.plays <= 1).length} artists were observed once or never — the dust field of the constellation.`,
        ],
        metrics: [
          { label: "top 5 share", value: pct(g.top5Share) },
          { label: "top 10 share", value: pct(g.top10Share) },
          { label: "artists to 50%", value: String(half) },
        ],
        visual: { kind: "lorenz", title: "cumulative share by artist rank", curve: g.curve, marker: g.curve[4] },
        caveat: CAVEAT,
      },
    };
  }

  if (/(skip|abandon|finish|complet|give up|gave up|bail)/.test(q)) {
    const c = completionTracks(ds);
    const worst = c.tracks.slice(0, 6);
    return {
      steps: [{ name: "get_completion_behavior", args: "min_plays=3", summary: `${c.tracks.length} tracks with 3+ plays` }],
      result: {
        answer: `${c.quickDropTotal} plays ended inside 30 seconds — ${pct(c.quickDropShare, 1)} of everything observed. The most abandoned track is “${worst[0]?.title}” by ${worst[0]?.artist}, left at ${pct(worst[0]?.avgCompletion ?? 0)} on average.`,
        insights: ["Quick drops are measured as played time under 30s.", "Tracks you always finish tend to belong to your top ten artists."],
        metrics: [
          { label: "quick drops", value: String(c.quickDropTotal), note: "under 30s" },
          { label: "of all plays", value: pct(c.quickDropShare, 1) },
        ],
        visual: { kind: "bars", title: "average completion — most abandoned", rows: worst.map((t) => ({ label: t.title, value: t.avgCompletion, display: pct(t.avgCompletion) })) },
        caveat: CAVEAT,
      },
    };
  }

  if (/(when|hour|night|morning|evening|pattern|trend|late|time of day|weekend)/.test(q)) {
    const m = hourlyMatrix(ds, now);
    const hours = Array<number>(24).fill(0);
    const days = Array<number>(7).fill(0);
    m.weeks.forEach((w) => w.matrix.forEach((row, wd) => row.forEach((v, h) => ((hours[h] += v), (days[wd] += v)))));
    const ph = hours.indexOf(Math.max(...hours));
    const pd = days.indexOf(Math.max(...days));
    const late = hours.slice(0, 4).reduce((a, b) => a + b, 0) / (hours.reduce((a, b) => a + b, 0) || 1);
    return {
      steps: [
        { name: "get_listening_patterns", args: "weeks=12", summary: `peak ${WD[m.peak.weekday]} ${hourLabel(m.peak.hour)}` },
        { name: "get_listening_windows", args: "granularity=hour", summary: `busiest hour ${hourLabel(ph)}` },
      ],
      result: {
        answer: `Your day peaks at ${hourLabel(ph)} and your week peaks on ${WD[pd]}. ${pct(late)} of plays land between midnight and 4 a.m. — the record shop is still open.`,
        insights: [`The single busiest slot is ${WD[m.peak.weekday]} at ${hourLabel(m.peak.hour)} with ${m.peak.plays} plays.`, "All times are UTC."],
        metrics: [
          { label: "peak hour", value: hourLabel(ph) },
          { label: "peak day", value: WD[pd] },
          { label: "after midnight", value: pct(late) },
        ],
        visual: { kind: "hours", title: "observed plays by hour (12 weeks)", values: hours },
        caveat: CAVEAT,
      },
    };
  }

  if (/(saved|dust|library|never|unplayed|neglect)/.test(q)) {
    const s = savedVsListened(ds);
    const oldest = s.tracks.filter((t) => t.plays === 0)[0];
    return {
      steps: [{ name: "get_saved_vs_listened", args: "window=all", summary: `${s.dustCount} of ${s.savedCount} saved tracks untouched` }],
      result: {
        answer: `${pct(s.dustLevel)} of your saved library has never shown up in the listening events — ${s.dustCount} tracks out of ${s.savedCount}.${
          oldest ? ` The longest-neglected is “${oldest.title}” by ${oldest.artist}.` : ""
        }`,
        insights: ["Saving is a promise; listening is a habit. The gap between them is the dust level."],
        metrics: [
          { label: "dust level", value: pct(s.dustLevel) },
          { label: "saved", value: String(s.savedCount) },
          { label: "untouched", value: String(s.dustCount) },
        ],
        caveat: CAVEAT,
      },
    };
  }

  if (/(country|where|genre|from|musicbrainz|origin)/.test(q)) {
    const rows = new Map<string, number>();
    g.nodes.slice(0, 40).forEach((n) => rows.set(n.country, (rows.get(n.country) ?? 0) + n.share));
    const sorted = [...rows.entries()].sort((a, b) => b[1] - a[1]).slice(0, 7);
    return {
      steps: [
        { name: "get_top_artists", args: "limit=40", summary: "40 artists collected" },
        { name: "musicbrainz_enrich", args: "batch=40", summary: `${rows.size} countries resolved` },
      ],
      result: {
        answer: `${sorted[0][0]} is your loudest country, home to ${pct(sorted[0][1])} of observed plays among your top 40 artists. The leading genre cluster is ${g.clusters[0].name} (${pct(g.clusters[0].share)}).`,
        insights: [`${g.clusters.length} genre clusters appear on the constellation.`, "Country and genre come from MusicBrainz enrichment."],
        metrics: [
          { label: "top country", value: sorted[0][0] },
          { label: "top cluster", value: g.clusters[0].name },
        ],
        visual: { kind: "bars", title: "share by artist country (top 40 artists)", rows: sorted.map(([c, v]) => ({ label: c, value: v, display: pct(v, 1) })) },
        caveat: CAVEAT,
      },
    };
  }

  const o = overview(ds, now);
  return {
    steps: [{ name: "get_listening_summary", args: "window=7d", summary: `${o.thisWeek.plays} plays this week` }],
    result: {
      answer: `This week the pipeline observed ${o.thisWeek.plays} plays — ${o.thisWeek.delta >= 0 ? "up" : "down"} ${pct(Math.abs(o.thisWeek.delta))} on last week. ${
        o.thisWeek.topArtist ? `${o.thisWeek.topArtist} led, and “${o.thisWeek.topTrack}” was the most repeated track. ` : ""
      }${o.thisWeek.newArtists} artists appeared for the first time.`,
      insights: [`Average completion this week: ${pct(o.thisWeek.avgCompletion)}.`, `Peak hour: ${hourLabel(o.thisWeek.peakHour)} UTC.`],
      metrics: [
        { label: "this week", value: String(o.thisWeek.plays), note: "observed plays" },
        { label: "minutes", value: String(o.thisWeek.minutes) },
        { label: "new artists", value: String(o.thisWeek.newArtists) },
      ],
      visual: { kind: "bars", title: "top artists — all time", rows: o.topArtists.slice(0, 6).map((a) => ({ label: a.name, value: a.share, display: pct(a.share, 1) })) },
      caveat: CAVEAT,
    },
  };
}

export function suggestions(ds: Dataset): string[] {
  const g = artistGraph(ds);
  const top = g.nodes[0]?.name ?? "my top artist";
  return [
    `Why is ${top} so dominant?`,
    "What do I abandon the fastest?",
    "When do I listen the most?",
    "How dusty is my saved library?",
    "Where are my artists from?",
  ];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function* analystStream(question: string, ds: Dataset, now = Date.now()): AsyncGenerator<AnalystEvent> {
  const { steps, result } = plan(question, ds, now);
  for (const s of steps) {
    yield { type: "tool", name: s.name, args: s.args };
    const ms = 420 + Math.floor(Math.random() * 380);
    await sleep(ms);
    yield { type: "tool_done", name: s.name, summary: s.summary, ms };
  }
  const words = result.answer.split(/(\s+)/);
  for (let i = 0; i < words.length; i += 2) {
    yield { type: "token", text: words.slice(i, i + 2).join("") };
    await sleep(22);
  }
  yield { type: "final", result };
}
