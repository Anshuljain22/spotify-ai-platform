"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { artistDetail, artistGraph, completionTracks, hourlyMatrix, overview, savedVsListened } from "@/lib/analytics/compute";
import { getMockDataset } from "@/lib/mock";
import { useRoom } from "@/lib/store";
import type { ArtistDetail, ArtistGraph, CompletionTracks, HourlyMatrix, Overview, PipelineHealth, SavedVsListened } from "@/lib/types";

const opts = { staleTime: 30000, retry: false, refetchOnWindowFocus: false } as const;

export const useOverview = () =>
  useQuery({ queryKey: ["overview"], queryFn: () => api<Overview>("/api/analytics/overview", () => overview(getMockDataset(), Date.now())), ...opts });

export const useArtistGraph = () =>
  useQuery({ queryKey: ["artist-graph"], queryFn: () => api<ArtistGraph>("/api/analytics/artist-graph", () => artistGraph(getMockDataset())), ...opts });

export const useHourly = () =>
  useQuery({ queryKey: ["hourly"], queryFn: () => api<HourlyMatrix>("/api/analytics/hourly-matrix", () => hourlyMatrix(getMockDataset(), Date.now())), ...opts });

export const useCompletion = () =>
  useQuery({ queryKey: ["completion"], queryFn: () => api<CompletionTracks>("/api/analytics/completion-tracks", () => completionTracks(getMockDataset())), ...opts });

export const useSaved = () =>
  useQuery({ queryKey: ["saved"], queryFn: () => api<SavedVsListened>("/api/analytics/saved-vs-listened-tracks", () => savedVsListened(getMockDataset())), ...opts });

export const useArtist = (id: string) =>
  useQuery({
    queryKey: ["artist", id],
    queryFn: () => api<ArtistDetail | null>(`/api/artists/${id}`, () => artistDetail(getMockDataset(), id)),
    ...opts,
  });

export const usePipelineHealth = () =>
  useQuery({
    queryKey: ["pipeline-health"],
    refetchInterval: 8000,
    staleTime: 0,
    retry: false,
    queryFn: () =>
      api<PipelineHealth>("/api/health/pipeline", () => {
        const at = useRoom.getState().stageAt;
        const detail = { spotify: "Web API poller (mock)", kafka: "topic spotify-listening", spark: "Structured Streaming", iceberg: "table listening_events" };
        return {
          topic: "spotify-listening",
          source: "simulated" as const,
          eventsToday: useRoom.getState().events.filter((e) => e.stage === "iceberg").length,
          nodes: (["spotify", "kafka", "spark", "iceberg"] as const).map((id) => ({
            id,
            label: id[0].toUpperCase() + id.slice(1),
            status: "up" as const,
            lastEventAt: at[id] ?? null,
            detail: detail[id],
          })),
        };
      }),
  });
