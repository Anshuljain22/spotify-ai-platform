import { create } from "zustand";
import { DEFAULT_PALETTE } from "@/lib/theme/extract";
import { STAGES } from "@/lib/types";
import type { NowPlaying, Palette, PipelineEvent, Stage } from "@/lib/types";

type Packet = { eventId: string; stage: number; at: number };

type RoomState = {
  now: NowPlaying | null;
  receivedAt: number;
  offline: boolean;
  palette: Palette;
  events: PipelineEvent[];
  packet: Packet | null;
  stageAt: Partial<Record<Stage, number>>;
  severed: Stage | null;
  setNow: (n: NowPlaying) => void;
  setOffline: (v: boolean) => void;
  setPalette: (p: Palette) => void;
  setEvents: (e: PipelineEvent[]) => void;
  pushEvent: (e: PipelineEvent) => void;
  setSevered: (s: Stage | null) => void;
};

export const useRoom = create<RoomState>((set, get) => ({
  now: null,
  receivedAt: 0,
  offline: false,
  palette: DEFAULT_PALETTE,
  events: [],
  packet: null,
  stageAt: {},
  severed: null,
  setNow: (n) => set({ now: n, receivedAt: Date.now() }),
  setOffline: (v) => (get().offline !== v ? set({ offline: v }) : undefined),
  setPalette: (p) => set({ palette: p }),
  setEvents: (events) => {
    const stageAt: Partial<Record<Stage, number>> = {};
    events.forEach((e) => (stageAt[e.stage] = e.ts));
    set({ events: events.slice(-60), stageAt });
  },
  pushEvent: (e) => {
    const { severed, events, stageAt } = get();
    const idx = STAGES.indexOf(e.stage);
    if (severed && idx >= STAGES.indexOf(severed)) return; // the tape is cut: downstream never hears about it
    set({
      events: [...events, e].slice(-60),
      stageAt: { ...stageAt, [e.stage]: e.ts },
      packet: { eventId: e.id, stage: idx, at: Date.now() },
    });
  },
  setSevered: (s) => set({ severed: s }),
}));
