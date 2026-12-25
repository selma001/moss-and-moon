import { HEARTS } from "@/game/friendship/bonds";

/** How fond somebody is, in hearts. */
export function Hearts({ count, className = "size-4" }: { count: number; className?: string }) {
  return (
    <span role="img" aria-label={`${count} of ${HEARTS} hearts`} className="flex shrink-0 gap-0.5">
      {Array.from({ length: HEARTS }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M12 20C2 13 3.5 4.5 8.5 4.5c1.8 0 2.9 1 3.5 2.2.6-1.2 1.7-2.2 3.5-2.2C20.5 4.5 22 13 12 20Z" fill={i < count ? "#d98a88" : "none"} stroke={i < count ? "#d98a88" : "#cbb197"} strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      ))}
    </span>
  );
}
