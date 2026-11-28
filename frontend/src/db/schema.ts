import { bigint, doublePrecision, integer, jsonb, pgTable, serial, text, index } from "drizzle-orm/pg-core";

export const artists = pgTable("artists", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  country: text("country").notNull(),
  genres: jsonb("genres").$type<string[]>().notNull(),
  cluster: text("cluster").notNull(),
});

export const tracks = pgTable("tracks", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  artistId: text("artist_id").notNull(),
  album: text("album").notNull(),
  durationMs: integer("duration_ms").notNull(),
  savedAt: bigint("saved_at", { mode: "number" }),
  seed: integer("seed").notNull(),
});

export const plays = pgTable(
  "plays",
  {
    id: serial("id").primaryKey(),
    trackId: text("track_id").notNull(),
    playedAt: bigint("played_at", { mode: "number" }).notNull(),
    completion: doublePrecision("completion").notNull(),
  },
  (t) => [index("plays_played_at_idx").on(t.playedAt)],
);
