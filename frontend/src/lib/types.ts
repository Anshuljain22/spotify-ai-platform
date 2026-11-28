// Shared domain + API types for The Listening Room.
// "Plays" are always *observed plays* — events captured by the pipeline, not official Spotify counts.

export type Artist = {
  id: string;
  name: string;
  country: string;
  genres: string[];
  cluster: string;
};

export type Track = {
  id: string;
  title: string;
  artistId: string;
  album: string;
  durationMs: number;
  savedAt: number | null;
  seed: number;
  artUrl?: string;
};

export type Play = { trackId: string; playedAt: number; completion: number };

export type Dataset = {
  artists: Artist[];
  tracks: Track[];
  plays: Play[];
  generatedAt: number;
};

export type TrackView = {
  id: string;
  title: string;
  artist: string;
  artistId: string;
  album: string;
  durationMs: number;
  seed: number;
  artUrl?: string;
};

export type NowPlaying = {
  status: "playing" | "paused" | "idle";
  track: TrackView | null;
  lastTrack: TrackView | null;
  startedAt: number;
  progressMs: number;
  serverTime: number;
  lastPlayedAt: number | null;
  source: "live" | "simulated";
};

export const STAGES = ["spotify", "kafka", "spark", "iceberg"] as const;
export type Stage = (typeof STAGES)[number];

export type PipelineEvent = {
  id: string;
  stage: Stage;
  trackId: string;
  title: string;
  artist: string;
  ts: number;
  topic: string;
  partition: number;
  offset: number;
};

export type PipelineHealth = {
  topic: string;
  source: "live" | "simulated";
  eventsToday: number;
  nodes: { id: Stage; label: string; status: "up" | "degraded" | "down"; lastEventAt: number | null; detail: string }[];
};

export type Overview = {
  totalPlays: number;
  uniqueArtists: number;
  uniqueTracks: number;
  savedTracks: number;
  hoursListened: number;
  lastPlayedAt: number | null;
  topArtists: { id: string; name: string; plays: number; share: number }[];
  thisWeek: {
    plays: number;
    prevPlays: number;
    delta: number;
    topArtist: string | null;
    topTrack: string | null;
    peakHour: number;
    avgCompletion: number;
    newArtists: number;
    minutes: number;
  };
};

export type GraphNode = {
  id: string;
  name: string;
  plays: number;
  share: number;
  country: string;
  genres: string[];
  cluster: string;
};

export type ArtistGraph = {
  nodes: GraphNode[];
  totalPlays: number;
  top5Share: number;
  top10Share: number;
  curve: { rank: number; cum: number }[];
  clusters: { name: string; count: number; share: number }[];
};

export type HourlyMatrix = {
  weeks: { start: number; matrix: number[][]; total: number }[];
  daily: { day: number; plays: number; minutes: number }[];
  peak: { weekday: number; hour: number; plays: number };
};

export type CompletionTrack = {
  id: string;
  title: string;
  artist: string;
  artistId: string;
  seed: number;
  plays: number;
  avgCompletion: number;
  quickDrops: number;
};

export type CompletionTracks = {
  tracks: CompletionTrack[];
  quickDropTotal: number;
  quickDropShare: number;
  totalPlays: number;
};

export type SavedTrack = {
  id: string;
  title: string;
  artist: string;
  artistId: string;
  seed: number;
  plays: number;
  savedAt: number;
  lastPlayedAt: number | null;
};

export type SavedVsListened = {
  tracks: SavedTrack[];
  savedCount: number;
  dustCount: number;
  dustLevel: number;
};

export type ArtistDetail = {
  artist: Artist;
  plays: number;
  share: number;
  rank: number;
  totalArtists: number;
  hours: number[];
  firstPlayAt: number | null;
  lastPlayAt: number | null;
  avgCompletion: number;
  tracks: { id: string; title: string; album: string; seed: number; plays: number; avgCompletion: number }[];
  neighbours: { id: string; name: string; plays: number }[];
};

export type Visual =
  | { kind: "bars"; title: string; rows: { label: string; value: number; display: string }[] }
  | { kind: "hours"; title: string; values: number[] }
  | { kind: "lorenz"; title: string; curve: { rank: number; cum: number }[]; marker: { rank: number; cum: number } };

export type AnalystResult = {
  answer: string;
  insights: string[];
  metrics: { label: string; value: string; note?: string }[];
  visual?: Visual;
  focusArtistId?: string;
  caveat: string;
};

export type AnalystEvent =
  | { type: "tool"; name: string; args: string }
  | { type: "tool_done"; name: string; summary: string; ms: number }
  | { type: "token"; text: string }
  | { type: "final"; result: AnalystResult };

export type Palette = { dominant: string; accent: string; shadow: string; light: string };
