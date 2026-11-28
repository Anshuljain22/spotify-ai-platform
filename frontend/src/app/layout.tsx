import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Instrument_Serif, JetBrains_Mono } from "next/font/google";
import type { ReactNode } from "react";
import { FloatingNav } from "@/components/shared/FloatingNav";
import { PipelineStrip } from "@/components/pipeline/PipelineStrip";
import { Providers } from "@/components/shared/Providers";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-instrument", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jbmono", display: "swap" });

export const metadata: Metadata = {
  title: "The Listening Room — Spotify AI Platform",
  description: "Your music taste as an environment. A live Spotify → Kafka → Spark → Iceberg pipeline you can watch, and an analyst you can ask.",
};

export const viewport: Viewport = { themeColor: "#1a120b" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${serif.variable} ${mono.variable}`}>
      <body>
        <Providers>
          <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:bg-acc focus:px-3 focus:py-2 focus:text-shade">
            Skip to content
          </a>
          <FloatingNav />
          <main id="main" className="pb-14">
            {children}
          </main>
          <PipelineStrip />
          <div className="grain" aria-hidden />
        </Providers>
      </body>
    </html>
  );
}
