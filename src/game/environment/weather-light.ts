import type { SeasonEffects } from "./seasons";
import type { Rgb, SkySample } from "./sky";
import type { Conditions } from "./weather";

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Fades a colour towards a soft, slightly cool grey of the same brightness. */
function veil([r, g, b]: Rgb, amount: number, brightness: number): Rgb {
  const grey = (r * 0.3 + g * 0.55 + b * 0.15) * brightness;
  return [mix(r, grey * 0.97, amount), mix(g, grey, amount), mix(b, grey * 1.06, amount)];
}

/** Lays the weather and the season over a clear sky. Clouds soften the light; they never make it gloomy. */
export function applyWeather(sky: SkySample, { cloud, sunlight }: Conditions, season: SeasonEffects): SkySample {
  const warm = (1 - cloud) * (1 - sky.night) * 0.12;
  const light = veil(sky.light, cloud * 0.6, 1);
  return {
    ...sky,
    zenith: veil(sky.zenith, cloud * 0.68, 0.95),
    horizon: veil(sky.horizon, cloud * 0.6, 0.93),
    light: [mix(light[0], 1, warm), mix(light[1], 0.9, warm), mix(light[2], 0.68, warm)],
    lightIntensity: sky.lightIntensity * mix(sunlight, 1, 0.12) * mix(1, season.sunlight, 0.5),
    // The clouds scatter some of what they hold back.
    ambientIntensity: sky.ambientIntensity * (1 - cloud * 0.08),
    cloud,
  };
}
