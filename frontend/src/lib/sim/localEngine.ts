import { trackView } from "@/lib/analytics/compute";
import { getMockDataset } from "@/lib/mock";
import { useRoom } from "@/lib/store";
import type { NowPlaying, Stage } from "@/lib/types";

// Offline playback simulator: used only when /api/now-playing is unreachable.
const DELAYS: [Stage, number][] = [
  ["spotify", 0],
  ["kafka", 450],
  ["spark", 1500],
  ["iceberg", 2800],
];

let running = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let seq = 0;
let offset = 900;
let current: { id: string; startedAt: number; paused: number | null } | null = null;

function publishNow(status: NowPlaying["status"]) {
  const ds = getMockDataset();
  const track = current ? trackView(ds, current.id) : null;
  const last = ds.plays[ds.plays.length - 1];
  const now = Date.now();
  useRoom.getState().setNow({
    status,
    track,
    lastTrack: last ? trackView(ds, last.trackId) : null,
    startedAt: current?.startedAt ?? 0,
    progressMs: current ? (current.paused ?? now - current.startedAt) : 0,
    serverTime: now,
    lastPlayedAt: now - 14 * 60000,
    source: "simulated",
  });
}

function fire(trackId: string) {
  const ds = getMockDataset();
  const v = trackView(ds, trackId)!;
  seq++;
  offset++;
  for (const [stage, d] of DELAYS) {
    const go = () =>
      useRoom.getState().pushEvent({ id: `local-${seq}`, stage, trackId, title: v.title, artist: v.artist, ts: Date.now(), topic: "spotify-listening", partition: 0, offset });
    d === 0 ? go() : setTimeout(go, d);
  }
}

function next(emit: boolean) {
  const ds = getMockDataset();
  const id = ds.plays[Math.floor(Math.random() * ds.plays.length)].trackId;
  const t = ds.tracks.find((x) => x.id === id)!;
  current = { id, startedAt: Date.now() - (emit ? 0 : t.durationMs * 0.3), paused: null };
  publishNow("playing");
  if (emit) fire(id);
  clearTimeout(timer);
  timer = setTimeout(() => next(true), t.durationMs * (emit ? 1 : 0.7));
}

export function startLocalEngine() {
  if (running) return;
  running = true;
  next(false);
}

export function localAct(action: "next" | "pause" | "resume") {
  if (!running || !current) return;
  if (action === "next") next(true);
  if (action === "pause" && current.paused === null) {
    current.paused = Date.now() - current.startedAt;
    clearTimeout(timer);
    publishNow("paused");
  }
  if (action === "resume" && current.paused !== null) {
    const t = getMockDataset().tracks.find((x) => x.id === current!.id)!;
    current.startedAt = Date.now() - current.paused;
    current.paused = null;
    publishNow("playing");
    timer = setTimeout(() => next(true), t.durationMs - (Date.now() - current.startedAt));
  }
}
