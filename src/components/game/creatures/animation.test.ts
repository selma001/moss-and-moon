import { expect, it } from "vitest";
import type { Creature } from "@/game/creatures/creature";
import { createFirstCreatures } from "@/game/creatures/population";
import { createFirstPlants } from "@/game/plants/first-plants";
import { animate, createMotion, keepApart } from "./animation";

const creatures = createFirstCreatures(7, 0, createFirstPlants(7, 0));
const puffkin = creatures.find(({ species }) => species === "puffkin")!;
const run = (creature: Creature, seconds: number, { calm = false, fps = 60, motion = createMotion() } = {}) =>
  Array.from({ length: Math.round(seconds * fps) }, (_, i) => animate(motion, creature, 0, { tick: i / fps, time: calm ? 1 : 1 + i / fps, delta: 1 / fps, calm, isHovered: false, night: 0 }));
const spread = (values: number[]) => Math.max(...values) - Math.min(...values);

it("bounces a playing puffkin, and not in calm motion", () => {
  const playing: Creature = { ...puffkin, activity: "bouncing", behavior: "play" };
  expect(spread(run(playing, 3).map(({ lift }) => lift))).toBeGreaterThan(0.2);
  expect(spread(run(playing, 3, { calm: true }).map(({ lift }) => lift))).toBeLessThan(0.01);
});

it("closes the eyes of a sleeper, gradually", () => {
  const motion = createMotion();
  run(puffkin, 1, { motion });
  const eyes = run({ ...puffkin, activity: "sleeping", behavior: "sleep" }, 2, { motion }).map((pose) => pose.eyes);
  expect(eyes[1]).toBeGreaterThan(0.6);
  expect(eyes.at(-1)).toBeLessThan(0.05);
});

it("blinks now and then, whoever it is", () => {
  for (let index = 0; index < 12; index++) {
    const poses = Array.from({ length: 600 }, (_, i) => animate(createMotion(), puffkin, index, { tick: 0, time: i / 60, delta: 1 / 60, calm: false, isHovered: false, night: 0 }));
    expect(poses.filter(({ eyes }) => eyes > 0.5).length).toBeGreaterThan(500);
  }
});

it("eases two overlapping creatures apart without shaking", () => {
  const motions = [createMotion(), createMotion()];
  let gaps: number[] = [];
  for (let i = 0; i < 180; i++) {
    const poses = motions.map((motion, k) => animate(motion, { ...puffkin, x: k * 0.1, z: 0 }, k, { tick: 0, time: 0, delta: 1 / 60, calm: false, isHovered: false, night: 0 }));
    gaps = [...gaps, Math.abs(poses[1]!.x - poses[0]!.x)];
    keepApart(motions, poses, 1 / 60);
  }
  expect(gaps.at(-1)).toBeGreaterThan(0.44);
  // Always growing: a gap that shrinks again would be seen as a tremble.
  gaps.slice(1).forEach((gap, i) => expect(gap).toBeGreaterThanOrEqual(gaps[i]! - 1e-6));
});
