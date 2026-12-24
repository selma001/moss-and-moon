import { expect, it } from "vitest";
import { sampleSky } from "./sky";

it("changes smoothly all day, including across midnight", () => {
  let previous = sampleSky(1439);
  for (let minute = 0; minute < 1440; minute++) {
    const now = sampleSky(minute);
    const channels = [...now.zenith, ...now.horizon, ...now.light, now.ambientIntensity, now.night];
    const before = [...previous.zenith, ...previous.horizon, ...previous.light, previous.ambientIntensity, previous.night];
    channels.forEach((value, i) => expect(Math.abs(value - before[i]!)).toBeLessThan(0.03));
    expect(Math.abs(now.lightIntensity - previous.lightIntensity)).toBeLessThan(0.06);
    previous = now;
  }
});

it("has the sun up at noon and down at midnight", () => {
  expect(sampleSky(720)).toMatchObject({ night: 0, sunHeight: 1 });
  expect(sampleSky(0)).toMatchObject({ night: 1, sunHeight: -1 });
});
