import { trackView } from "@/lib/analytics/compute";
import { getDataset, recordPlay } from "@/lib/server/data";
import type { NowPlaying, PipelineEvent, PipelineHealth, Stage } from "@/lib/types";

// A simulated playback + pipeline. In a real deployment this module is replaced by the
// FastAPI poller → Kafka → Spark → Iceberg path; the contract (NowPlaying, PipelineEvent) is the same.

type Sub = (e: PipelineEvent) => void;
type Room = {
  init: boolean;
  status: "playing" | "paused" | "idle";
  trackId: string | null;
  startedAt: number;
  pausedProgress: number;
  idleUntil: number;
  lastTrackId: string | null;
  lastPlayedAt: number | null;
  events: PipelineEvent[];
  subs: Set<Sub>;
  seq: number;
  offset: number;
  stageLast: Partial<Record<Stage, number>>;
  lock: Promise<unknown>;
};

const g = globalThis as typeof globalThis & { __room?: Room };
export const TOPIC = "spotify-listening";

function room(): Room {
  if (!g.__room) {
    g.__room = {
      init: false,
      status: "idle",
      trackId: null,
      startedAt: 0,
      pausedProgress: 0,
      idleUntil: 0,
      lastTrackId: null,
      lastPlayedAt: null,
      events: [],
      subs: new Set(),
      seq: 0,
      offset: 4200,
      stageLast: {},
      lock: Promise.resolve(),
    };
  }
  return g.__room;
}

function publish(r: Room, e: PipelineEvent) {
  r.events.push(e);
  if (r.events.length > 200) r.events.shift();
  r.stageLast[e.stage] = e.ts;
  r.subs.forEach((s) => s(e));
}

const STAGE_DELAY: [Stage, number][] = [
  ["spotify", 0],
  ["kafka", 450],
  ["spark", 1500],
  ["iceberg", 2800],
];

function emitTrackChange(r: Room, trackId: string, title: string, artist: string) {
  r.seq++;
  r.offset++;
  const id = `evt-${r.seq}`;
  const offset = r.offset;
  for (const [stage, delay] of STAGE_DELAY) {
    const fire = () => publish(r, { id, stage, trackId, title, artist, ts: Date.now(), topic: TOPIC, partition: 0, offset });
    if (delay === 0) fire();
    else setTimeout(fire, delay);
  }
}

async function startNext(emit: boolean) {
  const ds = await getDataset();
  const r = room();
  let id = ds.plays[Math.floor(Math.random() * ds.plays.length)].trackId;
  if (id === r.trackId) id = ds.tracks[Math.floor(Math.random() * ds.tracks.length)].id;
  r.trackId = id;
  r.status = "playing";
  r.startedAt = Date.now();
  if (emit) {
    const v = trackView(ds, id)!;
    emitTrackChange(r, id, v.title, v.artist);
  }
}

async function finishCurrent(completion: number) {
  const r = room();
  if (!r.trackId) return;
  await recordPlay(r.trackId, completion);
  r.lastTrackId = r.trackId;
  r.lastPlayedAt = Date.now();
}

async function doTick() {
  const ds = await getDataset();
  const r = room();
  const now = Date.now();
  if (!r.init) {
    r.init = true;
    await startNext(false);
    const t = ds.tracks.find((x) => x.id === r.trackId)!;
    r.startedAt = now - Math.floor(t.durationMs * (0.15 + Math.random() * 0.5));
    const last = ds.plays[ds.plays.length - 1];
    r.lastTrackId = last?.trackId ?? null;
    r.lastPlayedAt = last?.playedAt ?? null;
    return;
  }
  if (r.status === "playing" && r.trackId) {
    const t = ds.tracks.find((x) => x.id === r.trackId)!;
    if (now - r.startedAt >= t.durationMs) {
      await finishCurrent(1);
      if (Math.random() < 0.15) {
        r.status = "idle";
        r.idleUntil = now + 30000 + Math.random() * 30000;
        r.trackId = null;
      } else await startNext(true);
    }
  } else if (r.status === "idle" && now >= r.idleUntil) {
    await startNext(true);
  }
}

export async function tick() {
  const r = room();
  r.lock = r.lock.then(doTick).catch(() => undefined);
  await r.lock;
  return r;
}

export async function snapshot(): Promise<NowPlaying> {
  const r = await tick();
  const ds = await getDataset();
  const now = Date.now();
  const t = r.trackId ? ds.tracks.find((x) => x.id === r.trackId) : null;
  return {
    status: r.status,
    track: r.trackId ? trackView(ds, r.trackId) : null,
    lastTrack: r.lastTrackId ? trackView(ds, r.lastTrackId) : null,
    startedAt: r.startedAt,
    progressMs: r.status === "playing" ? Math.min(now - r.startedAt, t?.durationMs ?? 0) : r.status === "paused" ? r.pausedProgress : 0,
    serverTime: now,
    lastPlayedAt: r.lastPlayedAt,
    source: "simulated",
  };
}

export async function act(action: "next" | "pause" | "resume") {
  const ds = await getDataset();
  await tick();
  const r = room();
  const now = Date.now();
  if (action === "pause" && r.status === "playing") {
    r.pausedProgress = now - r.startedAt;
    r.status = "paused";
  } else if (action === "resume" && r.status === "paused") {
    r.startedAt = now - r.pausedProgress;
    r.status = "playing";
  } else if (action === "next") {
    if (r.trackId && r.status !== "idle") {
      const t = ds.tracks.find((x) => x.id === r.trackId)!;
      const prog = r.status === "paused" ? r.pausedProgress : now - r.startedAt;
      await finishCurrent(Math.min(1, prog / t.durationMs));
    }
    await startNext(true);
  }
  return snapshot();
}

export function subscribe(fn: Sub) {
  const r = room();
  r.subs.add(fn);
  return () => r.subs.delete(fn);
}

export function recentEvents(n = 24) {
  return room().events.slice(-n);
}

export async function health(): Promise<PipelineHealth> {
  const r = await tick();
  const dayStart = Math.floor(Date.now() / 86400000) * 86400000;
  const detail: Record<Stage, string> = {
    spotify: "Web API poller · emits on track change only",
    kafka: `topic ${TOPIC} · 1 partition`,
    spark: "Structured Streaming · micro-batch",
    iceberg: "table listening_events · append",
  };
  const labels: Record<Stage, string> = { spotify: "Spotify", kafka: "Kafka", spark: "Spark", iceberg: "Iceberg" };
  return {
    topic: TOPIC,
    source: "simulated",
    eventsToday: r.events.filter((e) => e.stage === "iceberg" && e.ts >= dayStart).length,
    nodes: (["spotify", "kafka", "spark", "iceberg"] as Stage[]).map((id) => ({
      id,
      label: labels[id],
      status: "up" as const,
      lastEventAt: r.stageLast[id] ?? null,
      detail: detail[id],
    })),
  };
}
