"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Receipt } from "@/components/shared/Receipt";
import { scrollToScene } from "@/components/shared/Providers";
import { useRoom } from "@/lib/store";

const SCENES = [
  { id: "pulse", label: "The Pulse" },
  { id: "week", label: "This week" },
  { id: "constellation", label: "Constellation" },
  { id: "clock", label: "Listening Clock" },
  { id: "shelf", label: "Dust Shelf" },
  { id: "graveyard", label: "Skip Graveyard" },
];

export function FloatingNav() {
  const [open, setOpen] = useState(false);
  const [receipt, setReceipt] = useState(false);
  const pathname = usePathname();
  const playing = useRoom((s) => s.now?.status === "playing");

  return (
    <>
      <Link href="/" className="label fixed left-4 top-4 z-[60] text-lite/80 mix-blend-difference hover:text-acc md:left-8 md:top-6">
        The Listening Room
      </Link>
      <div className="fixed right-4 top-3 z-[60] md:right-8 md:top-5">
        <button
          type="button"
          aria-expanded={open}
          aria-label={open ? "Close navigation" : "Open navigation"}
          onClick={() => setOpen((o) => !o)}
          className="relative grid h-12 w-12 place-items-center rounded-full border hair bg-shade/80 backdrop-blur"
        >
          <svg viewBox="0 0 40 40" className={`h-9 w-9 ${playing ? "[animation:reel_4s_linear_infinite]" : ""}`} aria-hidden>
            <circle cx="20" cy="20" r="18" fill="#0b0805" stroke="var(--c-light)" strokeOpacity=".25" />
            {[14, 11, 8].map((r) => (
              <circle key={r} cx="20" cy="20" r={r} fill="none" stroke="var(--c-light)" strokeOpacity=".12" />
            ))}
            <circle cx="20" cy="20" r="5.5" fill="var(--c-accent)" />
            <circle cx="20" cy="20" r="1.2" fill="#0b0805" />
            <path d="M20 2 A18 18 0 0 1 36 12" stroke="var(--c-light)" strokeOpacity=".5" fill="none" />
          </svg>
        </button>
        <AnimatePresence>
          {open && (
            <motion.nav
              initial={{ opacity: 0, y: -8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 260, damping: 24 }}
              className="absolute right-0 mt-3 w-60 border hair bg-shade/95 p-2 backdrop-blur-md"
              aria-label="Scenes"
            >
              {SCENES.map((s, i) => (
                <Link
                  key={s.id}
                  href={`/#${s.id}`}
                  onClick={(e) => {
                    setOpen(false);
                    if (pathname === "/") {
                      e.preventDefault();
                      scrollToScene(s.id);
                    }
                  }}
                  className="group flex items-baseline justify-between px-3 py-2 hover:bg-acc hover:text-shade"
                >
                  <span className="text-lg tracking-tight">{s.label}</span>
                  <span className="label opacity-50 group-hover:opacity-100">{String(i + 1).padStart(2, "0")}</span>
                </Link>
              ))}
              <div className="my-2 border-t hair" />
              <Link href="/booth" onClick={() => setOpen(false)} className="flex justify-between px-3 py-2 hover:bg-acc hover:text-shade">
                <span className="serif text-xl">Ask the Booth</span>
                <span className="label self-center">AI</span>
              </Link>
              <Link href="/pipeline" onClick={() => setOpen(false)} className="flex justify-between px-3 py-2 hover:bg-acc hover:text-shade">
                <span className="text-lg tracking-tight">Pipeline log</span>
                <span className="label self-center">nerd</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setReceipt(true);
                }}
                className="flex w-full justify-between px-3 py-2 text-left hover:bg-acc hover:text-shade"
              >
                <span className="text-lg tracking-tight">Print receipt</span>
                <span className="label self-center">png</span>
              </button>
            </motion.nav>
          )}
        </AnimatePresence>
      </div>
      <Receipt open={receipt} onClose={() => setReceipt(false)} />
    </>
  );
}
