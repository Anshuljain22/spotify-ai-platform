import type {
  ArtistDetail,
  ArtistGraph,
  CompletionTracks,
  Dataset,
  HourlyMatrix,
  Overview,
  SavedVsListened,
  TrackView,
} from "@/lib/types";

export const DAY = 86400000;
export const WEEK = 7 * DAY;

type TrackStat = { plays: number; sum: number; quick: number; last: number | null };

export function buildIndex(ds: Dataset) {
  const tmap = new Map(ds.tracks.map((t) => [t.id, t]));
  const amap = new Map(ds.artists.map((a) => [a.id, a]));
  const artistPlays = new Map<string, number>();
  const trackStats = new Map<string, TrackStat>();
  for (const p of ds.plays) {
    const t = tmap.get(p.trackId);
    if (!t) continue;
    artistPlays.set(t.artistId, (artistPlays.get(t.artistId) ?? 0) + 1);
    const s = trackStats.get(t.id) ?? { plays: 0, sum: 0, quick: 0, last: null };
    s.plays++;
    s.sum += p.completion;
    if (p.completion * t.durationMs < 30000) s.quick++;
    s.last = Math.max(s.last ?? 0, p.playedAt);
    trackStats.set(t.id, s);
  }
  const ranked = ds.artists
    .map((a) => ({ a, plays: artistPlays.get(a.id) ?? 0 }))
    .sort((x, y) => y.plays - x.plays || x.a.id.localeCompare(y.a.id));
  return { tmap, amap, artistPlays, trackStats, ranked };
}

export function trackView(ds: Dataset, trackId: string): TrackView | null {
  const t = ds.tracks.find((x) => x.id === trackId);
  if (!t) return null;
  const a = ds.artists.find((x) => x.id === t.artistId);
  return {
    id: t.id,
    title: t.title,
    artist: a?.name ?? "Unknown",
    artistId: t.artistId,
    album: t.album,
    durationMs: t.durationMs,
    seed: t.seed,
    artUrl: t.artUrl,
  };
}

export function overview(ds: Dataset, now: number): Overview {
  const ix = buildIndex(ds);
  const total = ds.plays.length;
  const hours = ds.plays.reduce((s, p) => s + p.completion * (ix.tmap.get(p.trackId)?.durationMs ?? 0), 0) / 3600000;
  const week = ds.plays.filter((p) => p.playedAt > now - WEEK);
  const prev = ds.plays.filter((p) => p.playedAt <= now - WEEK && p.playedAt > now - 2 * WEEK);
  const count = <K,>(keys: K[]) => {
    const m = new Map<K, number>();
    keys.forEach((k) => m.set(k, (m.get(k) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };
  const topA = count(week.map((p) => ix.tmap.get(p.trackId)?.artistId ?? ""));
  const topT = count(week.map((p) => p.trackId));
  const hoursW = count(week.map((p) => new Date(p.playedAt).getUTCHours()));
  const firstSeen = new Map<string, number>();
  for (const p of ds.plays) {
    const aid = ix.tmap.get(p.trackId)?.artistId ?? "";
    if (!firstSeen.has(aid)) firstSeen.set(aid, p.playedAt);
  }
  const newArtists = [...firstSeen.values()].filter((t) => t > now - WEEK).length;
  const minutes = week.reduce((s, p) => s + (p.completion * (ix.tmap.get(p.trackId)?.durationMs ?? 0)) / 60000, 0);
  return {
    totalPlays: total,
    uniqueArtists: ix.ranked.filter((r) => r.plays > 0).length,
    uniqueTracks: ix.trackStats.size,
    savedTracks: ds.tracks.filter((t) => t.savedAt).length,
    hoursListened: Math.round(hours),
    lastPlayedAt: ds.plays.length ? ds.plays[ds.plays.length - 1].playedAt : null,
    topArtists: ix.ranked.slice(0, 10).map((r) => ({ id: r.a.id, name: r.a.name, plays: r.plays, share: total ? r.plays / total : 0 })),
    thisWeek: {
      plays: week.length,
      prevPlays: prev.length,
      delta: prev.length ? (week.length - prev.length) / prev.length : 0,
      topArtist: topA[0] ? (ix.amap.get(topA[0][0])?.name ?? null) : null,
      topTrack: topT[0] ? (ix.tmap.get(topT[0][0])?.title ?? null) : null,
      peakHour: hoursW[0] ? hoursW[0][0] : 21,
      avgCompletion: week.length ? week.reduce((s, p) => s + p.completion, 0) / week.length : 0,
      newArtists,
      minutes: Math.round(minutes),
    },
  };
}

export function artistGraph(ds: Dataset): ArtistGraph {
  const ix = buildIndex(ds);
  const total = ds.plays.length || 1;
  const nodes = ix.ranked.map(({ a, plays }) => ({
    id: a.id,
    name: a.name,
    plays,
    share: plays / total,
    country: a.country,
    genres: a.genres,
    cluster: a.cluster,
  }));
  let cum = 0;
  const curve = nodes.map((n, i) => {
    cum += n.share;
    return { rank: i + 1, cum };
  });
  const cl = new Map<string, { count: number; share: number }>();
  nodes.forEach((n) => {
    const c = cl.get(n.cluster) ?? { count: 0, share: 0 };
    c.count++;
    c.share += n.share;
    cl.set(n.cluster, c);
  });
  return {
    nodes,
    totalPlays: ds.plays.length,
    top5Share: curve[4]?.cum ?? 0,
    top10Share: curve[9]?.cum ?? 0,
    curve,
    clusters: [...cl.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.share - a.share),
  };
}

export function mondayStart(now: number) {
  const d = new Date(now);
  const dayStart = Math.floor(now / DAY) * DAY;
  const wd = (d.getUTCDay() + 6) % 7;
  return dayStart - wd * DAY;
}

export function hourlyMatrix(ds: Dataset, now: number): HourlyMatrix {
  const ix = buildIndex(ds);
  const WEEKS = 12;
  const thisMon = mondayStart(now);
  const weeks = Array.from({ length: WEEKS }, (_, i) => ({
    start: thisMon - (WEEKS - 1 - i) * WEEK,
    matrix: Array.from({ length: 7 }, () => Array<number>(24).fill(0)),
    total: 0,
  }));
  const dayFrom = Math.floor(now / DAY) * DAY - 59 * DAY;
  const daily = Array.from({ length: 60 }, (_, i) => ({ day: dayFrom + i * DAY, plays: 0, minutes: 0 }));
  const overall = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  for (const p of ds.plays) {
    const d = new Date(p.playedAt);
    const wd = (d.getUTCDay() + 6) % 7;
    const h = d.getUTCHours();
    overall[wd][h]++;
    const k = Math.floor((p.playedAt - thisMon) / WEEK);
    const wi = WEEKS - 1 + k;
    if (wi >= 0 && wi < WEEKS) {
      weeks[wi].matrix[wd][h]++;
      weeks[wi].total++;
    }
    const di = Math.floor((p.playedAt - dayFrom) / DAY);
    if (di >= 0 && di < 60) {
      daily[di].plays++;
      daily[di].minutes += (p.completion * (ix.tmap.get(p.trackId)?.durationMs ?? 0)) / 60000;
    }
  }
  let peak = { weekday: 0, hour: 0, plays: 0 };
  overall.forEach((row, wd) => row.forEach((v, h) => v > peak.plays && (peak = { weekday: wd, hour: h, plays: v })));
  daily.forEach((d) => (d.minutes = Math.round(d.minutes)));
  return { weeks, daily, peak };
}

export function completionTracks(ds: Dataset): CompletionTracks {
  const ix = buildIndex(ds);
  let quickTotal = 0;
  ix.trackStats.forEach((s) => (quickTotal += s.quick));
  const rows = [...ix.trackStats.entries()]
    .filter(([, s]) => s.plays >= 3)
    .map(([id, s]) => {
      const t = ix.tmap.get(id)!;
      return {
        id,
        title: t.title,
        artist: ix.amap.get(t.artistId)?.name ?? "Unknown",
        artistId: t.artistId,
        seed: t.seed,
        plays: s.plays,
        avgCompletion: s.sum / s.plays,
        quickDrops: s.quick,
      };
    })
    .sort((a, b) => a.avgCompletion - b.avgCompletion);
  const tracks = rows.length > 160 ? [...rows.slice(0, 80), ...rows.slice(-80)] : rows;
  return {
    tracks,
    quickDropTotal: quickTotal,
    quickDropShare: ds.plays.length ? quickTotal / ds.plays.length : 0,
    totalPlays: ds.plays.length,
  };
}

export function savedVsListened(ds: Dataset): SavedVsListened {
  const ix = buildIndex(ds);
  const saved = ds.tracks
    .filter((t) => t.savedAt)
    .map((t) => ({
      id: t.id,
      title: t.title,
      artist: ix.amap.get(t.artistId)?.name ?? "Unknown",
      artistId: t.artistId,
      seed: t.seed,
      plays: ix.trackStats.get(t.id)?.plays ?? 0,
      savedAt: t.savedAt!,
      lastPlayedAt: ix.trackStats.get(t.id)?.last ?? null,
    }));
  const worn = saved.filter((s) => s.plays > 0).sort((a, b) => b.plays - a.plays).slice(0, 36);
  const dusty = saved.filter((s) => s.plays === 0).sort((a, b) => a.savedAt - b.savedAt).slice(0, 48);
  const dustCount = saved.length - saved.filter((s) => s.plays > 0).length;
  return {
    tracks: [...worn, ...dusty],
    savedCount: saved.length,
    dustCount,
    dustLevel: saved.length ? dustCount / saved.length : 0,
  };
}

export function artistDetail(ds: Dataset, id: string): ArtistDetail | null {
  const ix = buildIndex(ds);
  const artist = ix.amap.get(id);
  if (!artist) return null;
  const total = ds.plays.length || 1;
  const rank = ix.ranked.findIndex((r) => r.a.id === id) + 1;
  const hours = Array<number>(24).fill(0);
  let first: number | null = null;
  let last: number | null = null;
  let sum = 0;
  let n = 0;
  for (const p of ds.plays) {
    const t = ix.tmap.get(p.trackId);
    if (!t || t.artistId !== id) continue;
    hours[new Date(p.playedAt).getUTCHours()]++;
    first = first === null ? p.playedAt : Math.min(first, p.playedAt);
    last = last === null ? p.playedAt : Math.max(last, p.playedAt);
    sum += p.completion;
    n++;
  }
  const tracks = ds.tracks
    .filter((t) => t.artistId === id)
    .map((t) => {
      const s = ix.trackStats.get(t.id);
      return { id: t.id, title: t.title, album: t.album, seed: t.seed, plays: s?.plays ?? 0, avgCompletion: s ? s.sum / s.plays : 0 };
    })
    .sort((a, b) => b.plays - a.plays);
  const neighbours = ix.ranked
    .filter((r) => r.a.cluster === artist.cluster && r.a.id !== id)
    .slice(0, 6)
    .map((r) => ({ id: r.a.id, name: r.a.name, plays: r.plays }));
  return {
    artist,
    plays: n,
    share: n / total,
    rank,
    totalArtists: ds.artists.length,
    hours,
    firstPlayAt: first,
    lastPlayAt: last,
    avgCompletion: n ? sum / n : 0,
    tracks,
    neighbours,
  };
}
