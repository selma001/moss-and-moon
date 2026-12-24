import type { DayPhase } from "@/game/time/clock";

const HORIZON = "M3 19c4-3 6-3 9-1.5 3-1.5 6-1 9 1.5";

/** A small sun or moon over a hill, matching the time of day. */
export function PhaseIcon({ phase }: { phase: DayPhase }) {
  const height = phase === "day" || phase === "night" ? 9 : 14;
  return (
    <svg viewBox="0 0 24 24" className="size-7 shrink-0" aria-hidden="true">
      {phase === "night" ? (
        <path d="M15.5 13.2A6 6 0 0 1 9.4 4.4a6 6 0 1 0 6.1 8.8Z" fill="#758ca6" />
      ) : (
        <circle cx="12" cy={height} r="4.6" fill={phase === "dusk" ? "#e8afaf" : "#edbd6c"} />
      )}
      <path d={`${HORIZON}V22H3Z`} fill="#668c70" />
    </svg>
  );
}

export function LeafIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 19C4 10 9 4 20 4c0 11-6 16-15 15Z" />
      <path d="M5 19 14 10M10.5 13.5V9.6M8 16h4.4" />
    </svg>
  );
}

export function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 11.5 12 4.5l8 7" />
      <path d="M6.5 10v9h11v-9M10.5 19v-3.5a1.5 1.5 0 0 1 3 0V19" />
    </svg>
  );
}
