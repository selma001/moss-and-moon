import { mix, smoothstep } from "@/lib/noise";
import { createRng } from "@/lib/random";
import { type Season, seasonAt } from "./seasons";

export const WEATHER_KINDS = ["sunny", "cloudy", "rainy", "windy"] as const;
export type WeatherKind = (typeof WEATHER_KINDS)[number];

/** What a kind of weather does while it lasts. */
export interface Conditions {
  /** Share of the sunlight that reaches the ground. */
  sunlight: number;
  /** How much of the sky is covered, from 0 to 1. */
  cloud: number;
  /** How hard it rains, from 0 to 1. */
  rain: number;
  /** Strength of the wind. 1 is a light breeze. */
  wind: number;
  /** Added to the warmth of the season. */
  warmth: number;
}

interface WeatherDefinition extends Conditions {
  /** Shortest and longest spell, in ticks. */
  lasts: readonly [min: number, max: number];
  /** What may follow, and how likely it is. Rain always builds up from clouds. */
  next: Partial<Record<WeatherKind, number>>;
}

/** Data only: tune or add a kind of weather here. */
export const WEATHER: Record<WeatherKind, WeatherDefinition> = {
  sunny: { sunlight: 1, cloud: 0, rain: 0, wind: 1, warmth: 0.06, lasts: [240, 600], next: { cloudy: 3, windy: 1 } },
  cloudy: { sunlight: 0.55, cloud: 0.7, rain: 0, wind: 1.1, warmth: 0, lasts: [120, 300], next: { rainy: 4, sunny: 2, windy: 1 } },
  rainy: { sunlight: 0.35, cloud: 1, rain: 1, wind: 1.4, warmth: -0.06, lasts: [100, 260], next: { cloudy: 1, sunny: 2 } },
  windy: { sunlight: 0.85, cloud: 0.3, rain: 0, wind: 2.3, warmth: -0.04, lasts: [120, 300], next: { sunny: 2, cloudy: 2 } },
};

/** How much likelier each kind is in a season. Kinds that are not listed keep their usual chance. */
const SEASONAL_CHANCE: Record<Season, Partial<Record<WeatherKind, number>>> = {
  spring: { rainy: 1.3 },
  summer: { sunny: 1.6, rainy: 0.8 },
  autumn: { windy: 2, rainy: 1.2 },
  winter: { cloudy: 1.6, sunny: 0.7 },
};

/** Ticks one kind of weather takes to turn into the next. Shorter than the shortest spell. */
export const WEATHER_TRANSITION = 45;

export interface WeatherState {
  kind: WeatherKind;
  /** The weather it is still turning from, during the transition. */
  previous: WeatherKind;
  /** Ticks. */
  startedAt: number;
  endsAt: number;
  /** Counts the spells, so that each has its own random numbers. */
  spell: number;
}

const spellRng = (seed: number, spell: number) => createRng(seed, `weather-${spell}`);
const lengthOf = (kind: WeatherKind, roll: number) => Math.round(mix(...WEATHER[kind].lasts, roll));

/** Every island wakes up to sunshine. */
export function createWeather(seed: number, tick: number): WeatherState {
  return { kind: "sunny", previous: "sunny", startedAt: tick, endsAt: tick + lengthOf("sunny", spellRng(seed, 0).next()), spell: 0 };
}

/** Returns the same object until the spell is over. */
export function stepWeather(weather: WeatherState, seed: number, tick: number): WeatherState {
  if (tick < weather.endsAt) return weather;
  const spell = weather.spell + 1;
  const rng = spellRng(seed, spell);
  const chance = SEASONAL_CHANCE[seasonAt(tick)];
  const options = WEATHER_KINDS.map((kind) => ({ kind, weight: (WEATHER[weather.kind].next[kind] ?? 0) * (chance[kind] ?? 1) }));
  let roll = rng.next() * options.reduce((sum, { weight }) => sum + weight, 0);
  const kind = (options.find(({ weight }) => (roll -= weight) < 0) ?? options[0]!).kind;
  return { kind, previous: weather.kind, startedAt: tick, endsAt: tick + lengthOf(kind, rng.next()), spell };
}

/** Conditions at a moment, blended while the weather turns. Accepts fractional ticks for the renderer. */
export function sampleWeather({ kind, previous, startedAt }: WeatherState, tick: number): Conditions {
  const t = smoothstep(0, WEATHER_TRANSITION, tick - startedAt);
  const [from, to] = [WEATHER[previous], WEATHER[kind]];
  return {
    sunlight: mix(from.sunlight, to.sunlight, t),
    cloud: mix(from.cloud, to.cloud, t),
    rain: mix(from.rain, to.rain, t),
    wind: mix(from.wind, to.wind, t),
    warmth: mix(from.warmth, to.warmth, t),
  };
}
