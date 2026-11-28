"use client";

import { useEffect, useState } from "react";
import { API_BASE } from "@/lib/api/client";
import { coverUrl } from "@/lib/cover";
import { localAct, startLocalEngine } from "@/lib/sim/localEngine";
import { useRoom } from "@/lib/store";
import { applyPalette, DEFAULT_PALETTE, extractPalette } from "@/lib/theme/extract";
import type { NowPlaying, PipelineEvent } from "@/lib/types";

let local = false;

async function loadNow() {
  try {
    const res = await fetch(`${API_BASE}/api/now-playing`, { cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    useRoom.getState().setNow((await res.json()) as NowPlaying);
    useRoom.getState().setOffline(false);
  } catch {
    if (!local) {
      local = true;
      useRoom.getState().setOffline(true);
      startLocalEngine();
    }
  }
}

export async function cue(action: "next" | "pause" | "resume") {
  if (local) return localAct(action);
  try {
    const res = await fetch(`${API_BASE}/api/now-playing`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
    if (!res.ok) throw new Error();
    useRoom.getState().setNow((await res.json()) as NowPlaying);
  } catch {
    local = true;
    startLocalEngine();
    localAct(action);
  }
}

// Mounted once. Now-playing snapshot + SSE pipeline events, with polling and a local simulator as fallbacks.
export function useRoomEngine() {
  useEffect(() => {
    void loadNow();
    let es: EventSource | null = null;
    if (typeof EventSource !== "undefined") {
      es = new EventSource(`${API_BASE}/api/stream/events`);
      es.addEventListener("hello", (e) => {
        try {
          useRoom.getState().setEvents((JSON.parse((e as MessageEvent).data) as { events: PipelineEvent[] }).events);
        } catch {}
      });
      es.addEventListener("stage", (e) => {
        try {
          const ev = JSON.parse((e as MessageEvent).data) as PipelineEvent;
          if (ev.stage === "spotify") void loadNow();
          useRoom.getState().pushEvent(ev);
        } catch {}
      });
    }
    const poll = setInterval(() => {
      if (!local) void loadNow();
    }, 15000);
    return () => {
      es?.close();
      clearInterval(poll);
    };
  }, []);
}

export function useProgress(fps = 8) {
  const now = useRoom((s) => s.now);
  const at = useRoom((s) => s.receivedAt);
  const [p, setP] = useState(0);
  useEffect(() => {
    const calc = () => {
      if (!now) return 0;
      if (now.status !== "playing") return now.progressMs;
      return Math.min(now.track?.durationMs ?? 0, now.progressMs + (Date.now() - at));
    };
    setP(calc());
    const id = setInterval(() => setP(calc()), 1000 / fps);
    return () => clearInterval(id);
  }, [now, at, fps]);
  return p;
}

// Album art → palette → CSS variables (transitioned by @property in globals.css).
export function useAlbumTheme() {
  const track = useRoom((s) => s.now?.track ?? null);
  const status = useRoom((s) => s.now?.status);
  const seed = track?.seed;
  const art = track?.artUrl;
  useEffect(() => {
    let dead = false;
    if (seed === undefined || status === "idle") {
      useRoom.getState().setPalette(DEFAULT_PALETTE);
      applyPalette(DEFAULT_PALETTE);
      return;
    }
    void extractPalette(coverUrl(seed, art)).then((p) => {
      if (dead) return;
      useRoom.getState().setPalette(p);
      applyPalette(p);
    });
    return () => {
      dead = true;
    };
  }, [seed, art, status]);
}

export function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    setR(m.matches);
    const f = () => setR(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return r;
}

export function timeAgo(ts: number | null, nowMs = Date.now()) {
  if (!ts) return "a while ago";
  const s = Math.max(0, Math.round((nowMs - ts) / 1000));
  if (s < 60) return `${s} sec ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} hr ago`;
  return `${Math.round(h / 24)} days ago`;
}
