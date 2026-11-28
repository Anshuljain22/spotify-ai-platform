# Spotify AI Platform — Frontend ("The Listening Room")

Next.js 16 (App Router) dashboard for the Spotify AI Platform.

## Features

- **The Pulse (`/`)**: Live playback hero with procedural/cover-art palette extraction and visualizer
- **Pipeline Strip (`/pipeline`)**: Live SSE stage events (`spotify → kafka → spark → iceberg`) and pipeline health
- **Constellation**: Interactive artist star-map, genre clusters, and concentration curve (D3 + Canvas 2D)
- **Listening Clock**: Weekday × hour listening heatmap and 60-day volume view
- **Dust Shelf**: Saved tracks vs. observed plays
- **Skip Graveyard**: Completion rates and quick-drop (<30s) breakdown
- **Artist Detail (`/artist/[id]`)**: Per-artist stats, listening hours, tracks, and MusicBrainz metadata
- **Ask the Booth (`/booth`)**: Streaming AI Analyst interface with inline SVG charts

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) (or `npx next start -p 3001` after `npm run build` if port 3000 is in use).

## Environment Variables (Optional)

- `DATABASE_URL`: PostgreSQL connection string for persistent Drizzle ORM storage. If omitted, the server automatically runs with an in-memory dataset.
- `NEXT_PUBLIC_API_URL`: Base URL of the FastAPI backend (e.g. `http://127.0.0.1:8000`) when connecting to a live backend.

## Deployment (Vercel)

1. Import this repository in Vercel and set **Root Directory** to `frontend`.
2. Deploy — works out of the box in standalone mode, or attach `DATABASE_URL` for PostgreSQL persistence.

See [docs/FRONTEND_AUDIT.md](./docs/FRONTEND_AUDIT.md) for the full API contract and architecture notes.
