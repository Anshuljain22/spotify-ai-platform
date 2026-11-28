"use client";

import { toPng } from "html-to-image";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";
import { useOverview } from "@/lib/api/hooks";

function Barcode({ seedText }: { seedText: string }) {
  let h = 7;
  for (const c of seedText) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const bars: number[] = [];
  for (let i = 0; i < 46; i++) {
    h = (h * 1664525 + 1013904223) >>> 0;
    bars.push(1 + (h % 3));
  }
  let x = 0;
  return (
    <svg viewBox="0 0 200 36" className="h-9 w-full" aria-hidden>
      {bars.map((w, i) => {
        const el = i % 2 === 0 ? <rect key={i} x={x} y="0" width={w} height="36" fill="#1b140d" /> : null;
        x += w + 1.2;
        return el;
      })}
    </svg>
  );
}

export function Receipt({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data: o } = useOverview();
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!ref.current) return;
    setBusy(true);
    try {
      const url = await toPng(ref.current, { pixelRatio: 2, backgroundColor: "transparent", cacheBust: true });
      const a = document.createElement("a");
      a.href = url;
      a.download = "listening-room-receipt.png";
      a.click();
    } finally {
      setBusy(false);
    }
  };

  const date = new Date().toISOString().slice(0, 10);
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] grid place-items-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Listening receipt"
        >
          <motion.div
            initial={{ y: 80, rotate: -2 }}
            animate={{ y: 0, rotate: 0 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: "spring", stiffness: 180, damping: 20 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[340px]"
          >
            <div ref={ref} className="receipt paper px-6 pb-8 pt-7 font-mono text-[12px] leading-relaxed">
              <div className="text-center">
                <div className="serif text-3xl leading-none">The Listening Room</div>
                <div className="label mt-1 opacity-60">record shop · est. last tuesday</div>
              </div>
              <div className="my-4 border-t border-dashed border-pink/50" />
              <div className="flex justify-between"><span>DATE</span><span>{date}</span></div>
              <div className="flex justify-between"><span>CLERK</span><span>AI ANALYST</span></div>
              <div className="my-4 border-t border-dashed border-pink/50" />
              {o ? (
                <>
                  {o.topArtists.slice(0, 6).map((a, i) => (
                    <div key={a.id} className="flex justify-between gap-3">
                      <span className="truncate">{String(i + 1).padStart(2, "0")} {a.name.toUpperCase()}</span>
                      <span>{a.plays}</span>
                    </div>
                  ))}
                  <div className="my-4 border-t border-dashed border-pink/50" />
                  <div className="flex justify-between"><span>OBSERVED PLAYS</span><span>{o.totalPlays}</span></div>
                  <div className="flex justify-between"><span>ARTISTS</span><span>{o.uniqueArtists}</span></div>
                  <div className="flex justify-between"><span>HOURS</span><span>{o.hoursListened}</span></div>
                  <div className="flex justify-between"><span>THIS WEEK</span><span>{o.thisWeek.plays}</span></div>
                  <div className="mt-3 flex justify-between text-[14px] font-bold"><span>TOP 5 SHARE</span><span>{Math.round(o.topArtists.slice(0, 5).reduce((s, a) => s + a.share, 0) * 100)}%</span></div>
                </>
              ) : (
                <div className="py-8 text-center opacity-60">printing…</div>
              )}
              <div className="my-4 border-t border-dashed border-pink/50" />
              <Barcode seedText={`${date}${o?.totalPlays ?? 0}`} />
              <div className="mt-2 text-center text-[10px] opacity-60">
                THANK YOU FOR LISTENING.<br />counts are observed plays, not spotify&apos;s.
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={save} disabled={busy} className="btn flex-1 bg-acc text-shade">{busy ? "printing…" : "Download PNG"}</button>
              <button type="button" onClick={onClose} className="btn bg-shade">Close</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
