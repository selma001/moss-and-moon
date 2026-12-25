export interface Limits {
  /** Whether this visitor may ask once more. Counts the question if so. */
  allow(visitor: string, now: number): boolean;
}

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const MAX_VISITORS = 5_000;

/**
 * Keeps conversations from running up a bill: so many per visitor and minute, and so many per day
 * for everyone together. Counted in memory, so each server process keeps its own count.
 */
export function createLimits({ perMinute, perDay }: { perMinute: number; perDay: number }): Limits {
  let day = { since: -Infinity, count: 0 };
  const visitors = new Map<string, { since: number; count: number }>();
  return {
    allow(visitor, now) {
      if (now - day.since >= DAY) day = { since: now, count: 0 };
      if (day.count >= perDay) return false;
      if (visitors.size >= MAX_VISITORS) for (const [name, { since }] of visitors) if (now - since >= MINUTE) visitors.delete(name);
      const known = visitors.get(visitor);
      const recent = known && now - known.since < MINUTE ? known : { since: now, count: 0 };
      if (recent.count >= perMinute || (!known && visitors.size >= MAX_VISITORS)) return false;
      recent.count++;
      day.count++;
      visitors.set(visitor, recent);
      return true;
    },
  };
}
