"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

// A scene header: tiny mono index + hairline, then oversized type. Each scene supplies its own layout below.
export function SceneHead({ n, kicker, children, aside }: { n: string; kicker: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <header className="mb-10 md:mb-14">
      <div className="label mb-6 flex items-center gap-4 opacity-70">
        <span>§ {n}</span>
        <span className="h-px flex-1 bg-current opacity-30" />
        <span>{kicker}</span>
      </div>
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <h2 className="display max-w-4xl text-[clamp(2.8rem,8vw,7.5rem)]">{children}</h2>
        {aside && <div className="max-w-xs">{aside}</div>}
      </div>
    </header>
  );
}

export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ type: "spring", stiffness: 70, damping: 18, delay }}
    >
      {children}
    </motion.div>
  );
}
