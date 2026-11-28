"use client";

import dynamic from "next/dynamic";
import { Loading } from "@/components/shared/Skeleton";

const fallback = () => <div className="mx-auto max-w-[1500px] px-4 md:px-8"><Loading /></div>;

export const LazyConstellation = dynamic(() => import("@/components/constellation/Constellation").then((m) => m.Constellation), { ssr: false, loading: fallback });
export const LazyClock = dynamic(() => import("@/components/clock/ListeningClock").then((m) => m.ListeningClock), { ssr: false, loading: fallback });
export const LazyShelf = dynamic(() => import("@/components/dustshelf/DustShelf").then((m) => m.DustShelf), { ssr: false, loading: fallback });
export const LazyGraveyard = dynamic(() => import("@/components/skipgraveyard/SkipGraveyard").then((m) => m.SkipGraveyard), { ssr: false, loading: fallback });
