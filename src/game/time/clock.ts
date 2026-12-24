export const MINUTES_PER_DAY = 1440;
/** New islands begin at 7:00 on day 1. */
export const FIRST_MINUTE = 7 * 60;

export type DayPhase = "dawn" | "day" | "dusk" | "night";

export interface ClockReading {
  day: number;
  minuteOfDay: number;
  phase: DayPhase;
}

/** Accepts fractional ticks so the renderer can interpolate between steps. */
export function minuteOfDayAt(tick: number): number {
  return (FIRST_MINUTE + tick) % MINUTES_PER_DAY;
}

export function phaseAt(minuteOfDay: number): DayPhase {
  if (minuteOfDay < 300) return "night";
  if (minuteOfDay < 450) return "dawn";
  if (minuteOfDay < 1050) return "day";
  if (minuteOfDay < 1200) return "dusk";
  return "night";
}

export function readClock(tick: number): ClockReading {
  const minuteOfDay = minuteOfDayAt(tick);
  return {
    day: Math.floor((FIRST_MINUTE + tick) / MINUTES_PER_DAY) + 1,
    minuteOfDay,
    phase: phaseAt(minuteOfDay),
  };
}

/** 24-hour label, rounded down so the display changes gently. */
export function formatTime(minuteOfDay: number, stepMinutes = 10): string {
  const rounded = Math.floor(minuteOfDay / stepMinutes) * stepMinutes;
  const hours = Math.floor(rounded / 60);
  const minutes = rounded % 60;
  return `${hours}:${String(minutes).padStart(2, "0")}`;
}

export function formatDuration(minutes: number): string {
  const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;
  if (minutes < 60) return plural(Math.floor(minutes), "minute");
  if (minutes < MINUTES_PER_DAY) return plural(Math.floor(minutes / 60), "hour");
  return plural(Math.floor(minutes / MINUTES_PER_DAY), "day");
}
