import { MINUTES_PER_DAY } from "@/game/time/clock";

export type Rgb = [red: number, green: number, blue: number];

export interface SkySample {
  zenith: Rgb;
  horizon: Rgb;
  /** Colour of the sun by day and of the moon by night. */
  light: Rgb;
  lightIntensity: number;
  ambientIntensity: number;
  /** 0 by day, 1 in full night. */
  night: number;
  /** Height of the sun, from -1 (midnight) to 1 (noon). */
  sunHeight: number;
  /** East to west position of the sun, from -1 to 1. */
  sunAcross: number;
  /** How much of the sky is covered, from 0 to 1. Always 0 until the weather is applied. */
  cloud: number;
}

interface SkyKey {
  minute: number;
  zenith: Rgb;
  horizon: Rgb;
  light: Rgb;
  ambient: number;
  night: number;
}

function rgb(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

const key = (minute: number, zenith: string, horizon: string, light: string, ambient: number, night: number): SkyKey => ({
  minute,
  zenith: rgb(zenith),
  horizon: rgb(horizon),
  light: rgb(light),
  ambient,
  night,
});

const KEYS: readonly SkyKey[] = [
  key(0, "#1d2937", "#4c617b", "#a9bfdc", 0.75, 1),
  key(290, "#26334a", "#5d6c8c", "#a9bfdc", 0.8, 1),
  key(365, "#8f8fbd", "#e8b9b4", "#f3c3a4", 1.05, 0.35),
  key(450, "#a9bfd4", "#f5dcc0", "#f7dcae", 1.25, 0),
  key(720, "#93bccb", "#e6ecd9", "#fdf0d2", 1.4, 0),
  key(990, "#a3b9cf", "#f4dfb9", "#f4d9a6", 1.25, 0),
  key(1085, "#a393c6", "#f0b094", "#f2ad86", 1.05, 0.15),
  key(1150, "#56587f", "#ab94b8", "#b9a8d9", 0.85, 0.7),
  key(1230, "#1d2937", "#4c617b", "#a9bfdc", 0.75, 1),
  key(MINUTES_PER_DAY, "#1d2937", "#4c617b", "#a9bfdc", 0.75, 1),
];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

const sunAngleAt = (minuteOfDay: number) => ((minuteOfDay - 360) / MINUTES_PER_DAY) * Math.PI * 2;
/** Height of the sun, from -1 (midnight) to 1 (noon). */
export const sunHeightAt = (minuteOfDay: number) => Math.sin(sunAngleAt(minuteOfDay));

/** Pure function from the in-game clock to everything the lighting needs under a clear sky. */
export function sampleSky(minuteOfDay: number): SkySample {
  const nextIndex = Math.max(1, KEYS.findIndex((k) => k.minute > minuteOfDay));
  const from = KEYS[nextIndex - 1]!;
  const to = KEYS[nextIndex]!;
  const linear = Math.min(Math.max((minuteOfDay - from.minute) / (to.minute - from.minute), 0), 1);
  const t = linear * linear * (3 - 2 * linear);

  const sunHeight = sunHeightAt(minuteOfDay);
  // Fades to zero at the horizon, where the light source swaps between sun and moon.
  const strength = Math.min(Math.abs(sunHeight) * 3, 1);

  return {
    zenith: mixRgb(from.zenith, to.zenith, t),
    horizon: mixRgb(from.horizon, to.horizon, t),
    light: mixRgb(from.light, to.light, t),
    lightIntensity: strength * (sunHeight > 0 ? 2.4 : 1.1),
    ambientIntensity: mix(from.ambient, to.ambient, t),
    night: mix(from.night, to.night, t),
    sunHeight,
    sunAcross: -Math.cos(sunAngleAt(minuteOfDay)),
    cloud: 0,
  };
}
