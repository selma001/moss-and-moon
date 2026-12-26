import type { ReactNode } from "react";
import type { Category } from "@/game/interaction/kinds";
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

/** A small island under the moon. */
export function MoonrestIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15.5 3.5a4.2 4.2 0 1 0 4.7 6 3.7 3.7 0 0 1-4.7-6Z" />
      <path d="M4 15.5h16c-1 3-4 5-8 5s-7-2-8-5ZM7 15.5c.5-1.7 2-2.5 3.5-2" />
    </svg>
  );
}

export function SatchelIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 8.5V7a4 4 0 0 1 8 0v1.5" />
      <path d="M4.5 8.5h15l.8 9.5a2 2 0 0 1-2 2H5.7a2 2 0 0 1-2-2Z" />
      <path d="M4.3 11.5c2.5 3 12.9 3 15.4 0" />
      <path d="M12 13.7v2.6" />
    </svg>
  );
}

export function JournalIcon({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 6.5C9.5 4.8 6.5 4.5 3.5 5v13.5c3-.5 6-.2 8.5 1.5 2.5-1.7 5.5-2 8.5-1.5V5c-3-.5-6-.2-8.5 1.5Z" />
      <path d="M12 6.5V20" />
      <path d="M16.3 14.5c-.3-2.5.4-4.2 2-5.2M16.3 14.5c-1-.6-1.7-1.5-1.9-2.7" />
    </svg>
  );
}

export function TurnIcon({ isMirrored = false }: { isMirrored?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={`size-6 ${isMirrored ? "-scale-x-100" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12a7 7 0 1 0 2.5-5.4" />
      <path d="M8.2 2.8 7.3 6.8l4 .9" />
    </svg>
  );
}

export function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="m7 7 10 10M17 7 7 17" />
    </svg>
  );
}

const CATEGORY_SHAPES: Record<Category, ReactNode> = {
  home: (
    <>
      <path d="M6 11h12v8.5H6Z" fill="#c99a72" />
      <path d="M3.5 11.8 12 4.5l8.5 7.3Z" fill="#d2806f" />
      <path d="M10.2 19.5v-3.7a1.8 1.8 0 0 1 3.6 0v3.7Z" fill="#4b625c" />
    </>
  ),
  tree: (
    <>
      <path d="M11 13h2v7.5h-2Z" fill="#8c6a58" />
      <circle cx="12" cy="9.5" r="6" fill="#668c70" />
      <circle cx="10" cy="7.8" r="2.4" fill="#a8c69f" />
    </>
  ),
  water: (
    <>
      <path d="M12 3.5c3.6 4.4 5.8 7.3 5.8 10.2a5.8 5.8 0 0 1-11.6 0c0-2.9 2.2-5.8 5.8-10.2Z" fill="#6fa9b0" />
      <path d="M9.2 13.8a2.9 2.9 0 0 0 2.5 3" fill="none" stroke="#f8ecdd" strokeWidth="1.5" strokeLinecap="round" />
    </>
  ),
  stone: (
    <>
      <path d="M3.5 18.5 6 11.5l5-4 6 2.5 3.5 8.5Z" fill="#9d90a3" />
      <path d="m6 11.5 5-4 6 2.5-4.5 2.3Z" fill="#8bb07f" />
    </>
  ),
  flower: (
    <>
      {[0, 72, 144, 216, 288].map((turn) => (
        <circle key={turn} cx="12" cy="7.3" r="3.3" fill="#e8afaf" transform={`rotate(${turn} 12 12)`} />
      ))}
      <circle cx="12" cy="12" r="2.6" fill="#edbd6c" />
    </>
  ),
  mushroom: (
    <>
      <path d="M10 12h4l.8 7a1 1 0 0 1-1 1h-3.6a1 1 0 0 1-1-1Z" fill="#e9c9a8" />
      <path d="M3.8 12.8a8.2 8.2 0 0 1 16.4 0Z" fill="#b9a8d9" />
      <circle cx="9" cy="9.5" r="1.2" fill="#f8ecdd" />
      <circle cx="14.3" cy="8.5" r="1.5" fill="#f8ecdd" />
    </>
  ),
  greenery: (
    <>
      <path d="M12 20c-5-1-7.5-4.5-7.5-9.5 4.5.5 7.5 4 7.5 9.5Z" fill="#668c70" />
      <path d="M12 20c0-7 2.5-12 7.5-14 .5 7-2 12.5-7.5 14Z" fill="#a8c69f" />
    </>
  ),
  creature: (
    <>
      <path d="M7.5 10C5.5 5.5 7 3.5 8.5 4c1.5.5 2 3 2 5M16.5 10c2-4.5.5-6.5-1-6-1.5.5-2 3-2 5" fill="#f0c4b4" />
      <ellipse cx="12" cy="14" rx="7.5" ry="6.5" fill="#fbe9d8" />
      <circle cx="9.3" cy="13" r="1.1" fill="#4b625c" />
      <circle cx="14.7" cy="13" r="1.1" fill="#4b625c" />
      <path d="M10.8 15.5q1.2 1 2.4 0" stroke="#4b625c" strokeWidth="1" strokeLinecap="round" fill="none" />
    </>
  ),
  decoration: (
    <>
      <path d="M4 12.5h16v6.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1Z" fill="#c99a72" />
      <path d="M4 15.8h16" stroke="#8c6a58" strokeWidth="1" />
      <path d="M12 12.5V7M7.5 12.5c0-3-1.5-4-3-4.5M16.5 12.5c0-3 1.5-4 3-4.5" stroke="#668c70" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      <circle cx="12" cy="6" r="3" fill="#e8afaf" />
      <circle cx="12" cy="6" r="1.2" fill="#edbd6c" />
    </>
  ),
  curiosity: <path d="M12 3.5c.8 5 3.5 7.7 8.5 8.5-5 .8-7.7 3.5-8.5 8.5-.8-5-3.5-7.7-8.5-8.5 5-.8 7.7-3.5 8.5-8.5Z" fill="#edbd6c" />,
};

export function CategoryIcon({ category }: { category: Category }) {
  return (
    <svg viewBox="0 0 24 24" className="size-7" aria-hidden="true">
      {CATEGORY_SHAPES[category]}
    </svg>
  );
}
