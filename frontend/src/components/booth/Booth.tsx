"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { analystStream } from "@/lib/analyst/analyst";
import { API_BASE } from "@/lib/api/client";
import { useArtistGraph } from "@/lib/api/hooks";
import { getMockDataset } from "@/lib/mock";
import type { AnalystEvent, AnalystResult, Visual } from "@/lib/types";

type Step = { name: string; args: string; summary?: string; ms?: number; done: boolean };
type Entry = { id: number; q: string; steps: Step[]; text: string; result?: AnalystResult; status: "running" | "done" };

function reduce(e: Entry, ev: AnalystEvent): Entry {
  switch (ev.type) {
    case "tool":
      return { ...e, steps: [...e.steps, { name: ev.name, args: ev.args, done: false }] };
    case "tool_done": {
      const steps = [...e.steps];
      for (let i = steps.length - 1; i >= 0; i--) {
        if (steps[i].name === ev.name && !steps[i].done) {
          steps[i] = { ...steps[i], done: true, summary: ev.summary, ms: ev.ms };
          break;
        }
      }
      return { ...e, steps };
    }
    case "token":
      return { ...e, text: e.text + ev.text };
    case "final":
      return { ...e, result: ev.result, text: ev.result.answer, status: "done" };
  }
}

async function stream(q: string, onEvent: (ev: AnalystEvent) => void, reset: () => void) {
  try {
    const res = await fetch(`${API_BASE}/api/booth/ask`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: q }) });
    if (!res.ok || !res.body) throw new Error("bad response");
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i: number;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (line) onEvent(JSON.parse(line) as AnalystEvent);
      }
    }
  } catch {
    // API down: the same analyst runs in the browser against the mock crate.
    reset();
    for await (const ev of analystStream(q, getMockDataset())) onEvent(ev);
  }
}

/* ---------- signal chain: tool calls as patch cables */
function Cable({ live }: { live: boolean }) {
  return (
    <svg width="56" height="28" viewBox="0 0 56 28" className="shrink-0 overflow-visible" aria-hidden>
      <path d="M0 14 C 18 -4, 38 32, 56 14" fill="none" stroke="var(--c-accent)" strokeWidth="2" strokeLinecap="round" strokeDasharray={live ? "5 7" : "0"} strokeOpacity={live ? 1 : 0.55} style={live ? { animation: "dash-flow 0.6s linear infinite" } : undefined} />
      <circle cx="0" cy="14" r="3" fill="var(--c-accent)" />
      <circle cx="56" cy="14" r="3" fill="var(--c-accent)" />
    </svg>
  );
}

function SignalChain({ steps, running }: { steps: Step[]; running: boolean }) {
  return (
    <div className="flex flex-wrap items-start gap-y-4" aria-label="Tools the analyst called" role="list">
      <div role="listitem" className="label border hair px-3 py-2 opacity-70">question</div>
      {steps.map((s, i) => (
        <motion.div key={i} role="listitem" className="flex items-start" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}>
          <Cable live={!s.done} />
          <div className={`border px-3 py-2 ${s.done ? "hair" : "border-acc"}`}>
            <div className="label flex items-center gap-2">
              <span className={`inline-block h-1.5 w-1.5 rounded-full ${s.done ? "bg-acc" : "animate-pulse bg-acc shadow-[0_0_8px_var(--c-accent)]"}`} />
              {s.name}
              <span className="normal-case tracking-normal opacity-50">({s.args})</span>
            </div>
            {s.summary && <div className="label mt-1 normal-case tracking-normal text-lite/60">→ {s.summary} <span className="opacity-50">· {s.ms}ms</span></div>}
          </div>
        </motion.div>
      ))}
      {steps.length > 0 && (
        <div className="flex items-start">
          <Cable live={running} />
          <div className="label border hair px-3 py-2 opacity-70">voice</div>
        </div>
      )}
    </div>
  );
}

/* ---------- inline generative visuals */
function MiniViz({ v }: { v: Visual }) {
  if (v.kind === "bars") {
    const max = Math.max(...v.rows.map((r) => r.value), 0.0001);
    return (
      <figure>
        <figcaption className="label mb-3 opacity-60">{v.title}</figcaption>
        <ul className="space-y-2">
          {v.rows.map((r, i) => (
            <li key={r.label} className="grid grid-cols-[minmax(0,11rem)_1fr_3.5rem] items-center gap-3">
              <span className="serif truncate text-lg">{r.label}</span>
              <span className="h-[7px] bg-lite/10">
                <motion.span className="block h-full bg-acc" initial={{ width: 0 }} animate={{ width: `${(r.value / max) * 100}%` }} transition={{ delay: i * 0.05, type: "spring", stiffness: 80, damping: 18 }} />
              </span>
              <span className="label text-right opacity-70">{r.display}</span>
            </li>
          ))}
        </ul>
      </figure>
    );
  }
  if (v.kind === "hours") {
    const max = Math.max(...v.values, 1);
    return (
      <figure>
        <figcaption className="label mb-3 opacity-60">{v.title}</figcaption>
        <svg viewBox="0 0 240 70" className="w-full max-w-lg" role="img" aria-label={v.title}>
          {v.values.map((x, h) => (
            <g key={h}>
              <rect x={h * 10 + 1} y={60 - (x / max) * 56} width="8" height={(x / max) * 56} fill="var(--c-accent)" fillOpacity={0.35 + (x / max) * 0.65} />
              {h % 6 === 0 && <text x={h * 10 + 5} y="69" textAnchor="middle" fontSize="5" fill="var(--c-light)" fillOpacity=".5" className="label">{String(h).padStart(2, "0")}</text>}
            </g>
          ))}
        </svg>
      </figure>
    );
  }
  const N = v.curve.length;
  const pts = v.curve.map((c) => `${(Math.sqrt(c.rank / N) * 230 + 5).toFixed(1)},${(75 - c.cum * 70).toFixed(1)}`).join(" ");
  const mx = Math.sqrt(v.marker.rank / N) * 230 + 5;
  const my = 75 - v.marker.cum * 70;
  return (
    <figure>
      <figcaption className="label mb-3 opacity-60">{v.title}</figcaption>
      <svg viewBox="0 0 240 80" className="w-full max-w-lg" role="img" aria-label={v.title}>
        <line x1="5" y1="75" x2="235" y2="5" stroke="var(--c-light)" strokeOpacity=".25" strokeDasharray="2 3" />
        <polyline points={pts} fill="none" stroke="var(--c-accent)" strokeWidth="1.5" />
        <circle cx={mx} cy={my} r="3" fill="var(--c-shadow)" stroke="var(--c-accent)" strokeWidth="1.4" />
        <text x={mx + 6} y={my + 12} fontSize="7" fill="var(--c-light)" className="serif">{v.marker.rank} artists = {Math.round(v.marker.cum * 100)}%</text>
      </svg>
    </figure>
  );
}

function Answer({ e }: { e: Entry }) {
  const r = e.result;
  return (
    <motion.article initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} className="border-t hair py-10">
      <div className="label mb-5 flex items-center gap-3 text-acc">
        <span>you asked</span>
        <span className="h-px flex-1 bg-current opacity-30" />
      </div>
      <h2 className="display text-[clamp(1.6rem,3.6vw,3rem)] leading-[1.02] tracking-tight">{e.q}</h2>

      <div className="mt-8">
        <SignalChain steps={e.steps} running={e.status === "running" && !e.text} />
      </div>

      {(e.text || e.status === "running") && (
        <blockquote className="relative mt-10 max-w-5xl">
          <span aria-hidden className="serif absolute -left-2 -top-10 text-[8rem] leading-none text-acc/40 md:-left-10">“</span>
          <p className={`serif text-[clamp(1.7rem,3.8vw,3.4rem)] leading-[1.08] ${e.status === "running" ? "caret" : ""}`}>{e.text || " "}</p>
        </blockquote>
      )}

      {r && (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
          <dl className="mt-10 grid grid-cols-2 gap-px border hair bg-lite/10 sm:grid-cols-4">
            {r.metrics.map((m) => (
              <div key={m.label} className="bg-shade p-4">
                <dt className="label opacity-55">{m.label}</dt>
                <dd className="display mt-1 text-4xl">{m.value}</dd>
                {m.note && <div className="label opacity-45">{m.note}</div>}
              </div>
            ))}
          </dl>
          <div className="mt-10 grid gap-10 lg:grid-cols-[1.3fr_1fr]">
            {r.visual ? <MiniViz v={r.visual} /> : <div />}
            <ul className="space-y-3 border-l hair pl-5">
              {r.insights.map((i) => (
                <li key={i} className="text-base leading-snug text-lite/80"><span className="label mr-2 text-acc">note</span>{i}</li>
              ))}
              {r.focusArtistId && (
                <li><Link href={`/artist/${r.focusArtistId}`} className="btn mt-2 inline-block">Open artist page →</Link></li>
              )}
            </ul>
          </div>
          <p className="label mt-8 opacity-45">{r.caveat}</p>
        </motion.div>
      )}
    </motion.article>
  );
}

export function Booth() {
  const params = useSearchParams();
  const { data: graph } = useArtistGraph();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [input, setInput] = useState("");
  const idRef = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const busy = entries.some((e) => e.status === "running");

  const ask = useCallback((q: string) => {
    const text = q.trim();
    if (!text) return;
    const id = ++idRef.current;
    const upd = (fn: (e: Entry) => Entry) => setEntries((es) => es.map((e) => (e.id === id ? fn(e) : e)));
    setEntries((es) => [...es, { id, q: text, steps: [], text: "", status: "running" }]);
    setInput("");
    void stream(text, (ev) => upd((e) => reduce(e, ev)), () => upd((e) => ({ ...e, steps: [], text: "" })));
  }, []);

  useEffect(() => {
    const q = params.get("q");
    if (q && !started.current) {
      started.current = true;
      ask(q);
    }
  }, [params, ask]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [entries]);

  const top = graph?.nodes[0]?.name;
  const chips = [
    top ? `Why is ${top} so dominant?` : "Who is my top artist?",
    "What do I abandon the fastest?",
    "When do I listen the most?",
    "How dusty is my saved library?",
    "Where are my artists from?",
    "How concentrated is my listening?",
  ];

  return (
    <div className="relative min-h-[100svh] pb-56 pt-28">
      <div className="mx-auto max-w-[1200px] px-4 md:px-8">
        <div className="label mb-5 flex items-center gap-3 opacity-80">
          <span className={`inline-block h-2 w-2 rounded-full ${busy ? "animate-pulse bg-[#e5584a] shadow-[0_0_10px_#e5584a]" : "bg-lite/30"}`} />
          <span>{busy ? "on air" : "booth idle"}</span>
          <span className="h-px flex-1 bg-current opacity-25" />
          <span className="hidden sm:inline">analyst · tools → answer</span>
        </div>
        <h1 className="display text-[clamp(3.2rem,11vw,9.5rem)]">
          Ask the <span className="serif font-normal tracking-tight">Booth</span>
        </h1>
        <div className="mt-6 flex h-8 items-end gap-[3px]" aria-hidden>
          {Array.from({ length: 32 }).map((_, i) => (
            <span key={i} className="w-[5px] origin-bottom bg-acc/70" style={{ height: "100%", transform: "scaleY(.12)", animation: busy ? `vu ${0.5 + ((i * 37) % 7) / 10}s ease-in-out ${((i * 13) % 9) / 20}s infinite` : undefined }} />
          ))}
        </div>
        <p className="mt-6 max-w-xl text-lg text-lite/70">
          One question, a signal chain of analytics tools, and an answer pulled from your listening. Plays are always <em className="serif">observed</em> plays — what the pipeline caught, not what Spotify says.
        </p>

        {entries.length === 0 && (
          <div className="mt-12">
            <div className="label mb-3 opacity-55">try one — pulled from your data</div>
            <div className="flex flex-wrap gap-2">
              {chips.map((c) => (
                <button key={c} type="button" className="btn normal-case tracking-normal" onClick={() => ask(c)}>{c}</button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-12">
          {entries.map((e) => (
            <Answer key={e.id} e={e} />
          ))}
        </div>
        <div ref={endRef} />
      </div>

      <form
        className="fixed inset-x-0 bottom-12 z-40 border-t hair bg-shade/90 backdrop-blur-md"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) ask(input);
        }}
      >
        <div className="mx-auto max-w-[1200px] px-4 py-4 md:px-8">
          {entries.length > 0 && (
            <div className="hide-scroll mb-3 flex gap-2 overflow-x-auto">
              {chips.slice(0, 5).map((c) => (
                <button key={c} type="button" disabled={busy} className="label whitespace-nowrap border hair px-3 py-1.5 normal-case tracking-normal hover:bg-acc hover:text-shade disabled:opacity-40" onClick={() => ask(c)}>{c}</button>
              ))}
            </div>
          )}
          <label className="flex items-center gap-4">
            <span className="label text-acc">▸ ask</span>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Who is my top artist?"
              className="serif min-w-0 flex-1 border-b border-lite/30 bg-transparent py-2 text-2xl text-lite placeholder:text-lite/30 focus:border-acc focus:outline-none md:text-3xl"
              aria-label="Ask the analyst a question about your listening"
              maxLength={400}
            />
            <button type="submit" disabled={busy || !input.trim()} className="btn bg-acc text-shade disabled:opacity-40">Send</button>
          </label>
        </div>
      </form>
    </div>
  );
}
