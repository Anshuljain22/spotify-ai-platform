import type { Metadata } from "next";
import { Suspense } from "react";
import { Booth } from "@/components/booth/Booth";
import { Loading } from "@/components/shared/Skeleton";

export const metadata: Metadata = { title: "Ask the Booth — The Listening Room" };

export default function BoothPage() {
  return (
    <Suspense fallback={<Loading label="warming up the tubes…" />}>
      <Booth />
    </Suspense>
  );
}
