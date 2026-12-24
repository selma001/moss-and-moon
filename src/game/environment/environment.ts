import { minuteOfDayAt } from "@/game/time/clock";
import { smoothstep } from "@/lib/noise";
import { sampleSeason, type SeasonEffects } from "./seasons";
import { sunHeightAt } from "./sky";
import { sampleWeather, type WeatherState } from "./weather";

/** Everything outside a living thing that affects it. The only input plants get, and later creatures too. */
export interface Environment {
  /** Sunlight on the ground: 0 at night, 1 at a clear spring noon. */
  sunlight: number;
  /** 0 in daylight, 1 once the sun is well down. */
  night: number;
  rain: number;
  wind: number;
  /** From 0 (frost) to 1 (heat). */
  warmth: number;
  season: SeasonEffects;
}

/** Combines the time of day, the weather and the season. */
export function sampleEnvironment(weather: WeatherState, tick: number): Environment {
  const season = sampleSeason(tick);
  const conditions = sampleWeather(weather, tick);
  const sunHeight = sunHeightAt(minuteOfDayAt(tick));
  // Light builds quickly after dawn, then stays even through the middle of the day.
  const daylight = smoothstep(0, 0.6, sunHeight);
  return {
    sunlight: daylight * conditions.sunlight * season.sunlight,
    night: 1 - smoothstep(-0.25, 0.1, sunHeight),
    rain: conditions.rain,
    wind: conditions.wind,
    warmth: Math.min(Math.max(season.warmth + conditions.warmth + (daylight - 0.5) * 0.16, 0), 1),
    season,
  };
}
