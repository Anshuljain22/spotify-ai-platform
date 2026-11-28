// Themed loading state: a blank record spinning, not grey bars.
export function Loading({ label = "cueing up…", paper = false }: { label?: string; paper?: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-24" role="status" aria-live="polite">
      <svg viewBox="0 0 80 80" className="h-20 w-20 [animation:reel_2.4s_linear_infinite]" aria-hidden>
        <circle cx="40" cy="40" r="38" fill={paper ? "#1b140d" : "#0b0805"} stroke="currentColor" strokeOpacity=".3" />
        {[30, 24, 18].map((r) => (
          <circle key={r} cx="40" cy="40" r={r} fill="none" stroke="currentColor" strokeOpacity=".15" />
        ))}
        <circle cx="40" cy="40" r="10" fill="var(--c-accent)" />
        <path d="M40 4 A36 36 0 0 1 72 24" stroke="currentColor" strokeOpacity=".6" fill="none" />
      </svg>
      <span className="label opacity-60">{label}</span>
    </div>
  );
}

export function EmptyCrate({ title = "Empty crate.", note = "Nothing has been observed yet." }: { title?: string; note?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-24 text-center">
      <svg viewBox="0 0 120 70" className="w-40 opacity-70" aria-hidden>
        <path d="M6 24 L24 8 H96 L114 24 V62 H6 Z" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <path d="M6 24 H114" stroke="currentColor" strokeWidth="1.2" />
        <path d="M20 40 H100 M20 50 H100" stroke="currentColor" strokeOpacity=".4" strokeDasharray="3 4" />
      </svg>
      <div className="serif text-3xl">{title}</div>
      <div className="label opacity-60">{note}</div>
    </div>
  );
}
