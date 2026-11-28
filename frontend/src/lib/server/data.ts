import { sql } from "drizzle-orm";
import { db } from "@/db";
import { artists, plays, tracks } from "@/db/schema";
import { generateDataset } from "@/lib/mock/generate";
import { DAY } from "@/lib/analytics/compute";
import type { Dataset } from "@/lib/types";

const g = globalThis as typeof globalThis & { __roomDs?: Dataset; __roomDsP?: Promise<Dataset> };

async function ensureTables() {
  if (!db) return;
  await db.execute(sql`CREATE TABLE IF NOT EXISTS artists (id text PRIMARY KEY, name text NOT NULL, country text NOT NULL, genres jsonb NOT NULL, cluster text NOT NULL)`);
  await db.execute(sql`CREATE TABLE IF NOT EXISTS tracks (id text PRIMARY KEY, title text NOT NULL, artist_id text NOT NULL, album text NOT NULL, duration_ms integer NOT NULL, saved_at bigint, seed integer NOT NULL)`);
  await db.execute(sql`CREATE TABLE IF NOT EXISTS plays (id serial PRIMARY KEY, track_id text NOT NULL, played_at bigint NOT NULL, completion double precision NOT NULL)`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS plays_played_at_idx ON plays (played_at)`);
}

async function seed() {
  if (!db) return;
  const ds = generateDataset(Date.now());
  const chunk = <T,>(arr: T[], n: number) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));
  for (const c of chunk(ds.artists, 500)) await db.insert(artists).values(c);
  for (const c of chunk(ds.tracks, 500)) {
    await db.insert(tracks).values(c.map((t) => ({ id: t.id, title: t.title, artistId: t.artistId, album: t.album, durationMs: t.durationMs, savedAt: t.savedAt, seed: t.seed })));
  }
  for (const c of chunk(ds.plays, 1000)) await db.insert(plays).values(c);
}

async function load(): Promise<Dataset> {
  if (!db) return generateDataset(Date.now());
  try {
    await ensureTables();
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(artists);
    if (n === 0) await seed();
    const [a, t, p] = await Promise.all([
      db.select().from(artists),
      db.select().from(tracks),
      db.select({ trackId: plays.trackId, playedAt: plays.playedAt, completion: plays.completion }).from(plays).orderBy(plays.playedAt),
    ]);
    const ds: Dataset = {
      artists: a.map((x) => ({ id: x.id, name: x.name, country: x.country, genres: x.genres, cluster: x.cluster })),
      tracks: t.map((x) => ({ id: x.id, title: x.title, artistId: x.artistId, album: x.album, durationMs: x.durationMs, savedAt: x.savedAt, seed: x.seed })),
      plays: p,
      generatedAt: Date.now(),
    };
    // Keep the demo "fresh": slide the whole history forward by whole days if the seed has aged.
    const last = ds.plays.length ? ds.plays[ds.plays.length - 1].playedAt : Date.now();
    const shift = Math.floor((Date.now() - last) / DAY) * DAY;
    if (shift >= DAY) {
      ds.plays = ds.plays.map((x) => ({ ...x, playedAt: x.playedAt + shift }));
      ds.tracks = ds.tracks.map((x) => ({ ...x, savedAt: x.savedAt ? x.savedAt + shift : null }));
    }
    return ds;
  } catch {
    return generateDataset(Date.now());
  }
}

export async function getDataset(): Promise<Dataset> {
  if (g.__roomDs) return g.__roomDs;
  if (!g.__roomDsP) {
    g.__roomDsP = load()
      .then((ds) => (g.__roomDs = ds))
      .finally(() => {
        g.__roomDsP = undefined;
      });
  }
  return g.__roomDsP;
}

export async function recordPlay(trackId: string, completion: number) {
  const ds = await getDataset();
  const row = { trackId, playedAt: Date.now(), completion: Math.round(Math.max(0.01, Math.min(1, completion)) * 1000) / 1000 };
  ds.plays.push(row);
  try {
    if (db) await db.insert(plays).values(row);
  } catch {
    // The in-memory dataset already has it; the demo keeps going.
  }
}
