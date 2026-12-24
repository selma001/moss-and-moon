/** A small sprig, between a title and its text. */
export function Flourish({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 144 18" className={className} aria-hidden="true">
      <path d="M6 9c22-7 40 5 58 0M138 9c-22-7-40 5-58 0" stroke="#a8c69f" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      {[24, 42, 102, 120].map((x, i) => <path key={x} d="M0 0c-3.5-3-3.5-6.5 0-9 3.5 2.5 3.5 6 0 9Z" fill={i % 2 ? "#a8c69f" : "#c3d8b4"} transform={`translate(${x} ${8 - (i % 2)}) rotate(${x < 72 ? 50 : -50}) scale(.75)`} />)}
      {[0, 72, 144, 216, 288].map((turn) => <circle key={turn} cx="72" cy="5.8" r="2.5" fill="#b9a8d9" transform={`rotate(${turn} 72 9)`} />)}
      <circle cx="72" cy="9" r="1.9" fill="#edbd6c" />
    </svg>
  );
}

/** Progress as a vine that grows a leaf for each part of the way. */
export function ProgressVine({ found, total, label }: { found: number; total: number; label: string }) {
  const share = total > 0 ? found / total : 0;
  return (
    <div className="mt-2 flex items-center gap-3">
      <svg viewBox="0 0 200 16" className="h-4 min-w-0 flex-1" preserveAspectRatio="xMinYMid meet" aria-hidden="true">
        <path d="M2 9c33-7 65 7 98 0s65-7 98 0" stroke="#ead8bd" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        <path d="M2 9c33-7 65 7 98 0s65-7 98 0" pathLength={1} strokeDasharray={`${share} 1`} stroke="#8fae88" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity={share > 0 ? 1 : 0} />
        {Array.from({ length: 10 }, (_, i) => {
          const isGrown = share > 0 && (i + 0.5) / 10 <= share;
          return <path key={i} d="M0 0c-4-3-4-7 0-9 4 2 4 6 0 9Z" fill={isGrown ? (i % 3 === 2 ? "#b9a8d9" : "#a8c69f") : "#f0e2cb"} transform={`translate(${12 + i * 19.5} 9) rotate(${i % 2 ? 150 : 30}) scale(.8)`} />;
        })}
      </svg>
      <span className="shrink-0 text-sm font-bold tabular-nums">{label}</span>
    </div>
  );
}
