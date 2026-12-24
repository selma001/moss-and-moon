import { describe, expect, it } from "vitest";
import { MINUTES_PER_DAY } from "@/game/time/clock";
import { sampleEnvironment } from "./environment";
import { DAYS_PER_SEASON, sampleSeason, SEASON_EFFECTS, seasonAt } from "./seasons";
import { sampleSky } from "./sky";
import { type Conditions, createWeather, sampleWeather, stepWeather, WEATHER, WEATHER_TRANSITION, type WeatherKind, type WeatherState } from "./weather";
import { applyWeather } from "./weather-light";

const SEED = 11;
/** Ticks start at 7:00 on day 1. */
const at = (day: number, hour: number) => (day - 1) * MINUTES_PER_DAY + (hour - 7) * 60;
const settled = (kind: WeatherKind): WeatherState => ({ kind, previous: kind, startedAt: 0, endsAt: Infinity, spell: 0 });
/** Every spell of a stretch of weather. */
function spells(seed: number, ticks: number): WeatherState[] {
  const found = [createWeather(seed, 0)];
  for (let tick = 1; tick <= ticks; tick++) {
    const next = stepWeather(found.at(-1)!, seed, tick);
    if (next !== found.at(-1)) found.push(next);
  }
  return found;
}

describe("seasons", () => {
  it("follow each other with the world clock, and come round again", () => {
    expect([1, 8, 15, 22, 29].map((day) => seasonAt(at(day, 12)))).toEqual(["spring", "summer", "autumn", "winter", "spring"]);
  });

  it("begin at midnight, and new islands wake up in plain spring", () => {
    expect(seasonAt(at(DAYS_PER_SEASON + 1, 0) - 1)).toBe("spring");
    expect(seasonAt(at(DAYS_PER_SEASON + 1, 0))).toBe("summer");
    expect(sampleSeason(0)).toEqual(SEASON_EFFECTS.spring);
  });

  it("drift into each other instead of switching", () => {
    let previous = sampleSeason(0);
    for (let tick = 10; tick < MINUTES_PER_DAY * 30; tick += 10) {
      const now = sampleSeason(tick);
      for (const key of Object.keys(now) as (keyof typeof now)[]) expect(Math.abs(now[key] - previous[key])).toBeLessThan(0.02);
      previous = now;
    }
  });
});

describe("weather", () => {
  const year = spells(SEED, MINUTES_PER_DAY * 28);

  it("is the same for the same seed and different for another", () => {
    expect(spells(SEED, 5000)).toEqual(spells(SEED, 5000));
    expect(spells(SEED, 5000)).not.toEqual(spells(SEED + 1, 5000));
  });

  it("starts sunny and brings every kind within a year", () => {
    expect(year[0]!.kind).toBe("sunny");
    expect(new Set(year.map(({ kind }) => kind)).size).toBe(4);
  });

  it("only changes as its table allows, for as long as its table says", () => {
    year.forEach((spell, i) => {
      const [min, max] = WEATHER[spell.kind].lasts;
      expect(spell.endsAt - spell.startedAt).toBeGreaterThanOrEqual(min);
      expect(spell.endsAt - spell.startedAt).toBeLessThanOrEqual(max);
      const before = year[i - 1];
      if (!before) return;
      expect(spell.previous).toBe(before.kind);
      expect(spell.startedAt).toBe(before.endsAt);
      expect(WEATHER[before.kind].next[spell.kind]).toBeGreaterThan(0);
    });
  });

  it("turns gradually, and has settled before any spell can end", () => {
    for (const { lasts } of Object.values(WEATHER)) expect(lasts[0]).toBeGreaterThan(WEATHER_TRANSITION);
    const turning: WeatherState = { kind: "rainy", previous: "cloudy", startedAt: 100, endsAt: 300, spell: 1 };
    let previous = sampleWeather(turning, 100);
    expect(previous.rain).toBe(0);
    for (let tick = 101; tick <= 100 + WEATHER_TRANSITION; tick++) {
      const now = sampleWeather(turning, tick);
      for (const key of Object.keys(now) as (keyof Conditions)[]) expect(Math.abs(now[key] - previous[key])).toBeLessThan(0.05);
      previous = now;
    }
    expect(previous.rain).toBe(1);
  });
});

describe("environment", () => {
  const noon = at(1, 12);

  it("has sunlight by day only, building up after dawn", () => {
    const light = [0, 7, 9, 12, 17, 22].map((hour) => sampleEnvironment(settled("sunny"), at(2, hour)).sunlight);
    expect(light[0]).toBe(0);
    expect(light[1]).toBeGreaterThan(0);
    expect(light[2]).toBeGreaterThan(light[1]!);
    expect(light[3]).toBe(1);
    expect(light[4]).toBeLessThan(light[3]!);
    expect(light[5]).toBe(0);
  });

  it("knows night from day, and nights are cooler", () => {
    const [day, night] = [sampleEnvironment(settled("sunny"), noon), sampleEnvironment(settled("sunny"), at(2, 0))];
    expect([day.night, night.night]).toEqual([0, 1]);
    expect(night.warmth).toBeLessThan(day.warmth);
  });

  it("gives each weather its own effects at the same hour", () => {
    const [sunny, cloudy, rainy, windy] = (["sunny", "cloudy", "rainy", "windy"] as const).map((kind) => sampleEnvironment(settled(kind), noon));
    expect(sunny!.sunlight).toBeGreaterThan(cloudy!.sunlight);
    expect(cloudy!.sunlight).toBeGreaterThan(rainy!.sunlight);
    expect([sunny!.rain, cloudy!.rain, rainy!.rain, windy!.rain]).toEqual([0, 0, 1, 0]);
    expect(windy!.wind).toBeGreaterThan(rainy!.wind);
  });

  it("is brighter in summer and colder in winter", () => {
    const [spring, summer, , winter] = [2, 9, 16, 23].map((day) => sampleEnvironment(settled("sunny"), at(day, 12)));
    expect(summer!.sunlight).toBeGreaterThan(spring!.sunlight);
    expect(winter!.warmth).toBeLessThan(spring!.warmth);
  });
});

describe("weather in the sky", () => {
  const { spring } = SEASON_EFFECTS;

  it("dims and greys the light under clouds, and keeps every colour valid", () => {
    for (let minute = 0; minute < MINUTES_PER_DAY; minute += 30) {
      const clear = applyWeather(sampleSky(minute), WEATHER.sunny, spring);
      const rainy = applyWeather(sampleSky(minute), WEATHER.rainy, spring);
      if (clear.lightIntensity > 0) expect(rainy.lightIntensity).toBeLessThan(clear.lightIntensity);
      expect([clear.cloud, rainy.cloud]).toEqual([0, 1]);
      const spread = (color: readonly number[]) => Math.max(...color) - Math.min(...color);
      expect(spread(rainy.zenith)).toBeLessThan(spread(clear.zenith));
      for (const channel of [clear, rainy].flatMap((sky) => [...sky.zenith, ...sky.horizon, ...sky.light])) {
        expect(channel).toBeGreaterThanOrEqual(0);
        expect(channel).toBeLessThanOrEqual(1);
      }
    }
  });

  it("never blacks out the day", () => {
    expect(applyWeather(sampleSky(720), WEATHER.rainy, SEASON_EFFECTS.winter).lightIntensity).toBeGreaterThan(0.7);
  });
});
