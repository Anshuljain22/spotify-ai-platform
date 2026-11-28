import type { Artist, Dataset, Play, Track } from "@/lib/types";

// Deterministic PRNG so the DB seed and the in-browser mock fallback tell the same story.
export function mulberry32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const CLUSTERS = [
  "dream pop",
  "post-punk",
  "synthwave",
  "ambient",
  "indie folk",
  "soul",
  "jazz",
  "hip hop",
  "shoegaze",
  "afrobeats",
  "bossa nova",
  "techno",
] as const;

const COUNTRY_BY_CLUSTER: Record<string, string[]> = {
  "dream pop": ["GB", "SE", "US", "AU"],
  "post-punk": ["GB", "IE", "US", "DE"],
  synthwave: ["US", "SE", "FR", "FI"],
  ambient: ["JP", "IS", "DE", "GB"],
  "indie folk": ["US", "CA", "NO", "GB"],
  soul: ["US", "GB", "IE"],
  jazz: ["US", "FR", "GB", "JP"],
  "hip hop": ["US", "KR", "GB", "FR"],
  shoegaze: ["GB", "NO", "US", "JP"],
  afrobeats: ["NG", "GH", "GB"],
  "bossa nova": ["BR", "PT", "JP"],
  techno: ["DE", "NL", "GB", "BE"],
};

const SECOND_GENRE = [
  "art rock",
  "lo-fi",
  "neo-soul",
  "chamber pop",
  "electronica",
  "downtempo",
  "psychedelia",
  "new wave",
  "trip hop",
  "folk rock",
];

const HEAD: [string, string, string][] = [
  ["Halcyon Drive", "synthwave", "US"],
  ["Noor Valentine", "dream pop", "GB"],
  ["The Slow Parade", "indie folk", "US"],
  ["Kiri Matsuda", "ambient", "JP"],
  ["Obsidian Choir", "post-punk", "GB"],
  ["Lune & Lantern", "bossa nova", "BR"],
  ["Dagny Frost", "shoegaze", "NO"],
  ["Cassius Bell", "soul", "US"],
  ["Tomas Varga", "techno", "DE"],
  ["Ayo Adebanjo", "afrobeats", "NG"],
  ["Velvet Static", "dream pop", "AU"],
  ["Moth Parliament", "post-punk", "IE"],
  ["Iris Calloway", "jazz", "US"],
  ["Paper Satellites", "indie folk", "CA"],
  ["Sable Ruins", "ambient", "IS"],
  ["Orla Quinn", "soul", "IE"],
  ["Neon Cartographers", "synthwave", "SE"],
  ["Femi Okoro", "afrobeats", "NG"],
  ["Bruma", "bossa nova", "PT"],
  ["Lowtide", "shoegaze", "GB"],
  ["Cobalt Mercy", "hip hop", "US"],
  ["Rue Delacroix", "jazz", "FR"],
  ["Static Orchard", "techno", "NL"],
  ["Juno Park", "hip hop", "KR"],
];

const ADJ = "Quiet Golden Hollow Paper Neon Slow Velvet Midnight Faded Electric Salt Glass Amber Distant Pale Rusted Silver Wild Gentle Burning Frozen Lucky Little Broken Marble Soft Crimson Ivory Lunar Tidal Static Tender Wandering Sunken Brittle Ghost Copper Smoke Honey Orbit Cedar Linen Dusk Winter Cobalt Plain Ember Foxglove Harbor Violet".split(" ");
const NOUN = "Parade Satellites Choir Orchard Lantern Harbor Cartographers Ruins Parliament Signal Motel Garden Radio Tides Atlas Engines Hours Machines Rooms Arcade Weather Ferry Station Ghosts Orchids Carousel Cinema Archive Pilots Seasons Kites Mirrors Villa Postcards Anthem Embers Moons Rivers Circuits Sparrows Tapes Windows".split(" ");
const T1 = "Static Hearts|Night Swimming|Paper Moons|Slow Burn|Glass Houses|Back Roads|Harbor Lights|Second Sun|Tin Roof|Low Orbit|Soft Landing|Salt & Honey|Afterimage|Ghost Town Radio|Cold Open|Daylight Saving|Rooftop Weather|Velvet Hour|Lost Frequencies|Small Fires|Blue Hour|Long Way Down|Tape Hiss|Moth to Glass|Closing Time|Sunday Static|Wire & Wool|Undertow|Cinder|Halfway Home|Dim the Lights|Orange Light|Satellite Eyes|Paper Planes|Neon Bloom|After Rain|Slow Dancer|Late Bus|Amber Alert|Third Floor".split("|");
const ALB = "Soft Machines|Night Shift|Slow Weather|Paper Years|Low Light|Harbor|Static Bloom|Afterglow|Small Hours|Salt|Dust & Velvet|Cassette Summer|Rooms|Orbit|Field Notes|Blue Hour|Long Exposure|Side B".split("|");

export const ANCHOR_DAYS = 90;

export function generateDataset(anchor: number = Date.now(), seed = 20240611): Dataset {
  const rng = mulberry32(seed);
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rng() * arr.length)];

  // ---------- artists
  const artists: Artist[] = [];
  const used = new Set<string>();
  HEAD.forEach(([name, cluster, country], i) => {
    used.add(name);
    artists.push({
      id: `a${String(i + 1).padStart(3, "0")}`,
      name,
      cluster,
      country,
      genres: [cluster, pick(SECOND_GENRE)],
    });
  });
  const TOTAL_ARTISTS = 520;
  let guard = 0;
  while (artists.length < TOTAL_ARTISTS && guard++ < 20000) {
    const name = `${rng() < 0.5 ? "The " : ""}${pick(ADJ)} ${pick(NOUN)}`;
    if (used.has(name)) continue;
    used.add(name);
    const cluster = pick(CLUSTERS);
    artists.push({
      id: `a${String(artists.length + 1).padStart(3, "0")}`,
      name,
      cluster,
      country: pick(COUNTRY_BY_CLUSTER[cluster]),
      genres: [cluster, pick(SECOND_GENRE)],
    });
  }

  // ---------- tracks
  const tracks: Track[] = [];
  artists.forEach((artist, ai) => {
    const n = ai < 24 ? 6 + Math.floor(rng() * 5) : 1 + Math.floor(rng() * 3);
    const album = `${pick(ALB)}`;
    const titles = new Set<string>();
    for (let k = 0; k < n; k++) {
      let title = pick(T1);
      let tries = 0;
      while (titles.has(title) && tries++ < 10) title = `${pick(T1)} ${pick(["II", "(Reprise)", "– Live", "(Night Mix)", "Part 2"])}`;
      titles.add(title);
      const savedP = ai < 24 ? 0.62 : 0.42;
      tracks.push({
        id: `t${String(tracks.length + 1).padStart(4, "0")}`,
        title,
        artistId: artist.id,
        album,
        durationMs: 140000 + Math.floor(rng() * 150000),
        savedAt: rng() < savedP ? anchor - Math.floor(rng() * 420 * 86400000) : null,
        seed: Math.floor(rng() * 1e9),
      });
    }
  });

  // ---------- plays (zipf over artists, zipf over each artist's tracks)
  const byArtist = new Map<string, Track[]>();
  tracks.forEach((t) => {
    const l = byArtist.get(t.artistId) ?? [];
    l.push(t);
    byArtist.set(t.artistId, l);
  });
  const aw = artists.map((_, i) => 1 / Math.pow(i + 1, 1.08));
  const aCum: number[] = [];
  aw.reduce((s, w, i) => (aCum[i] = s + w), 0);
  const aTot = aCum[aCum.length - 1];
  const bisect = (cum: number[], x: number) => {
    let lo = 0,
      hi = cum.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] < x) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };

  const HOUR_WEEK = [3, 2, 1, 1, 1, 2, 5, 9, 10, 6, 5, 5, 6, 6, 6, 7, 8, 9, 10, 11, 13, 14, 12, 7];
  const HOUR_WKND = [8, 6, 4, 2, 1, 1, 2, 3, 5, 7, 8, 8, 8, 8, 8, 8, 9, 10, 11, 12, 13, 13, 12, 10];
  const cumOf = (w: number[]) => {
    const c: number[] = [];
    w.reduce((s, x, i) => (c[i] = s + x), 0);
    return c;
  };
  const cWeek = cumOf(HOUR_WEEK);
  const cWknd = cumOf(HOUR_WKND);

  const TOTAL_PLAYS = 5200;
  const plays: Play[] = [];
  const dayMs = 86400000;
  const todayStart = Math.floor(anchor / dayMs) * dayMs;
  for (let i = 0; i < TOTAL_PLAYS; i++) {
    const ai = bisect(aCum, rng() * aTot);
    const list = byArtist.get(artists[ai].id)!;
    const tw = list.map((_, k) => 1 / Math.pow(k + 1, 1.3));
    const tc = cumOf(tw);
    const track = list[bisect(tc, rng() * tc[tc.length - 1])];

    const d = Math.floor(Math.pow(rng(), 1.35) * ANCHOR_DAYS);
    const dayStart = todayStart - d * dayMs;
    const wd = new Date(dayStart).getUTCDay();
    const cum = wd === 0 || wd === 6 ? cWknd : cWeek;
    const hour = bisect(cum, rng() * cum[cum.length - 1]);
    let playedAt = dayStart + hour * 3600000 + Math.floor(rng() * 3600000);
    if (playedAt > anchor) playedAt = anchor - Math.floor(rng() * 3600000 * 3) - 60000;

    const bias = 0.04 + 0.62 * (((track.seed % 997) / 997) ** 1.5);
    const u = rng();
    let completion: number;
    if (u < bias * 0.8) completion = 0.02 + rng() * 0.26;
    else if (u < bias + 0.1) completion = 0.4 + rng() * 0.5;
    else completion = 0.92 + rng() * 0.08;
    plays.push({ trackId: track.id, playedAt, completion: Math.round(completion * 1000) / 1000 });
  }
  plays.sort((a, b) => a.playedAt - b.playedAt);

  return { artists, tracks, plays, generatedAt: anchor };
}
