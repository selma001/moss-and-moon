import { FIRST_MINUTE, MINUTES_PER_DAY } from "@/game/time/clock";
import { mix, smoothstep } from "@/lib/noise";

export const SEASONS = ["spring", "summer", "autumn", "winter"] as const;
export type Season = (typeof SEASONS)[number];

export const DAYS_PER_SEASON = 7;

/** How a season bends the environment. 1 leaves a value as it is, unless noted. */
export interface SeasonEffects {
  sunlight: number;
  growth: number;
  /** How readily plants open their flowers. */
  bloom: number;
  waterUse: number;
  /** Average warmth, from 0 (frost) to 1 (heat). */
  warmth: number;
  /** Multiplied over leaves and grass. */
  leafRed: number;
  leafGreen: number;
  leafBlue: number;
}

/** Data only: tune a season here without touching any system. */
export const SEASON_EFFECTS: Record<Season, SeasonEffects> = {
  spring: { sunlight: 1, growth: 1.25, bloom: 1.4, waterUse: 0.9, warmth: 0.5, leafRed: 1, leafGreen: 1, leafBlue: 1 },
  summer: { sunlight: 1.15, growth: 1.1, bloom: 1.1, waterUse: 1.5, warmth: 0.72, leafRed: 1.02, leafGreen: 1.03, leafBlue: 0.93 },
  autumn: { sunlight: 0.9, growth: 0.75, bloom: 0.6, waterUse: 0.8, warmth: 0.42, leafRed: 1.2, leafGreen: 0.92, leafBlue: 0.72 },
  winter: { sunlight: 0.72, growth: 0.3, bloom: 0.15, waterUse: 0.45, warmth: 0.16, leafRed: 0.96, leafGreen: 0.97, leafBlue: 1.08 },
};

const daysAt = (tick: number) => (FIRST_MINUTE + tick) / MINUTES_PER_DAY;

export function seasonAt(tick: number): Season {
  return SEASONS[Math.floor(daysAt(tick) / DAYS_PER_SEASON) % SEASONS.length]!;
}

/** The effects of the season at a moment of the world clock. The last day of a season drifts into the next. */
export function sampleSeason(tick: number): SeasonEffects {
  const season = seasonAt(tick);
  const from = SEASON_EFFECTS[season];
  const t = smoothstep(DAYS_PER_SEASON - 1, DAYS_PER_SEASON, daysAt(tick) % DAYS_PER_SEASON);
  if (t === 0) return from;
  const to = SEASON_EFFECTS[SEASONS[(SEASONS.indexOf(season) + 1) % SEASONS.length]!];
  const blended = { ...from };
  for (const key of Object.keys(from) as (keyof SeasonEffects)[]) blended[key] = mix(from[key], to[key], t);
  return blended;
}
