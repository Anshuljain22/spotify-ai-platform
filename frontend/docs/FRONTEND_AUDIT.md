# Frontend audit — Spotify AI Platform → "The Listening Room"

> **Provenance.** Only the repo README was readable (no access to `src/api.py` or `frontend/app/page.tsx`).
> Everything below marked **assumed** must be checked against the real FastAPI app before wiring `NEXT_PUBLIC_API_URL` to it.
> This build runs against a self-contained Next.js API + PostgreSQL (Drizzle) that implements the same contract, with a
> client-side mock fallback, so the UI works with Kafka / Spark / Postgres / FastAPI all down.

## 1. API contract implemented (same-origin `/api/*`)

| Route | Method | Purpose | Response |
|---|---|---|---|
| `/api/now-playing` | GET | current playback snapshot | `NowPlaying` `{status, track, lastTrack, startedAt, progressMs, serverTime, lastPlayedAt, source}` |
| `/api/now-playing` | POST `{action: next\|pause\|resume}` | demo transport (simulated source only) | `NowPlaying` |
| `/api/stream/events` | GET (SSE) | `hello` (recent) + `stage` events: spotify → kafka → spark → iceberg per track change | `PipelineEvent` |
| `/api/health/pipeline` | GET | node status, last event times, topic | `PipelineHealth` |
| `/api/analytics/overview` | GET | totals + "this week" editorial summary | `Overview` |
| `/api/analytics/artist-graph` | GET | artists with share, genres, country, cluster + concentration curve | `ArtistGraph` |
| `/api/analytics/hourly-matrix` | GET | weekday × hour counts for 12 weeks + 60 daily volumes | `HourlyMatrix` |
| `/api/analytics/completion-tracks` | GET | per-track completion + quick drops (<30 s) | `CompletionTracks` |
| `/api/analytics/saved-vs-listened-tracks` | GET | saved tracks with observed plays, dust level | `SavedVsListened` |
| `/api/artists/[id]` | GET | artist detail (stats, hours, tracks, MusicBrainz fields) | `ArtistDetail` |
| `/api/booth/ask` | POST `{question}` | NDJSON stream: `tool` → `tool_done` → `token`… → `final` | `AnalystEvent` |
| `/api/health` | GET | platform healthcheck | `{ok}` |

TypeScript definitions: `src/lib/types.ts`. Typed client with mock fallback: `src/lib/api/client.ts` + `hooks.ts`.

**Mapping to the existing FastAPI app (assumed).** The README lists these analytics areas, which map one-to-one onto the endpoints
above: current playback, overview metrics, listening activity, top artists/tracks, listening profile, artist concentration,
saved vs listened, completion behaviour, recent listening, AI Analyst. To point at the real backend, set
`NEXT_PUBLIC_API_URL=http://127.0.0.1:8000` and either (a) add the `/analytics/*`, `/stream/events`, `/health/pipeline` routes
listed in the brief §7 as additive `/v2/` endpoints, or (b) add a thin adapter in `src/lib/api/client.ts`. No existing endpoint
needs renaming.

## 2. Scenes and their data sources

| Scene | Component | Feeds from |
|---|---|---|
| The Pulse (hero) | `pulse/Pulse` | `/now-playing`, SSE → store; palette from cover art |
| Live Pipeline Strip | `pipeline/PipelineStrip` | SSE stage events, `/health/pipeline` |
| This week | `shared/ThisWeek` | `/analytics/overview` |
| Constellation | `constellation/*` | `/analytics/artist-graph` |
| Listening Clock | `clock/ListeningClock` | `/analytics/hourly-matrix` |
| Dust Shelf | `dustshelf/DustShelf` | `/analytics/saved-vs-listened-tracks` |
| Skip Graveyard | `skipgraveyard/SkipGraveyard` | `/analytics/completion-tracks` |
| Ask the Booth | `booth/Booth` | `/booth/ask` (NDJSON) |
| Artist page | `app/artist/[id]` | `/artists/[id]` |
| Pipeline log | `app/pipeline` | SSE, `/health/pipeline` |

## 3. AI Analyst response shape

```ts
tool        { name, args }                       // e.g. get_top_artists, musicbrainz_enrich
tool_done   { name, summary, ms }
token       { text }                             // streamed narration
final       { answer, insights[], metrics[{label,value,note?}], visual?, focusArtistId?, caveat }
```
`visual` is one of `bars | hours | lorenz` and is rendered as an inline custom SVG. The in-repo analyst is deterministic
(keyword → tool routing); swap `analystStream` for a proxy to the LangGraph/Gemini agent that emits the same events.
Tool names mirror the README's capability list. Counts are always labelled **observed plays**.

## 4. Fields available for design

- Cover art: `Track.artUrl` (Spotify image URL) — falls back to a procedural SVG cover keyed by `seed`.
  Remote art must be CORS-readable for palette extraction; otherwise the default amber palette is used.
- Artist ids, `country`, `genres[]`, `cluster` (MusicBrainz), `playedAt` (epoch ms), `completion` (0–1).
- Not used: audio-features / audio-analysis (deprecated for new Spotify apps). The visualizer is procedural
  (palette + `progress_ms` + a seed-derived pseudo-tempo of 84–143 bpm).

## 5. Gaps and decisions

| Gap | Decision |
|---|---|
| No real Kafka/Spark/Iceberg here | `/api/stream/events` simulates the four hops with realistic stagger; UI labels it **simulated feed** |
| `node-vibrant` | replaced by a ~60-line canvas quantiser (`lib/theme/extract.ts`) — no dependency, clamped for contrast |
| GSAP ScrollTrigger | Lenis (smooth scroll) + Motion `whileInView` instead |
| Play counts | everywhere named *observed plays* |
| Constellation wheel-zoom | requires ctrl/⌘ + scroll so the page still scrolls; +/−/Reset buttons and pinch also work |
| react-three-fiber | not used; Canvas 2D holds 520 stars at 60 fps with a pre-solved force layout |
