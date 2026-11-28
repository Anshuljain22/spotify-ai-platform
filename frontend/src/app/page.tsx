import Link from "next/link";
import { Pulse } from "@/components/pulse/Pulse";
import { LazyClock, LazyConstellation, LazyGraveyard, LazyShelf } from "@/components/shared/LazyScenes";
import { ThisWeek } from "@/components/shared/ThisWeek";

export default function Home() {
  return (
    <>
      <Pulse />
      <ThisWeek />
      <LazyConstellation />
      <LazyClock />
      <LazyShelf />
      <LazyGraveyard />
      <section className="mx-auto max-w-[1500px] px-4 py-32 md:px-8">
        <div className="label mb-6 flex items-center gap-4 opacity-70">
          <span>§ 06</span>
          <span className="h-px flex-1 bg-current opacity-30" />
          <span>last scene</span>
        </div>
        <Link href="/booth" className="group block">
          <div className="display text-[clamp(3rem,10vw,9rem)] transition-colors group-hover:text-acc">
            Got a <span className="serif font-normal tracking-tight">question?</span>
          </div>
          <div className="label mt-6 flex items-center gap-3 opacity-70">
            <span>ask the booth — a LangGraph-style analyst with a visible signal chain</span>
            <span className="transition-transform group-hover:translate-x-2">→</span>
          </div>
        </Link>
        <footer className="label mt-28 flex flex-wrap justify-between gap-4 border-t hair pt-6 opacity-50">
          <span>Spotify AI Platform · Next.js · FastAPI · Kafka · Spark · Iceberg</span>
          <span>“plays” = observed plays, not official spotify counts</span>
        </footer>
      </section>
    </>
  );
}
