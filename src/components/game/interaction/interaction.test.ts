import { InstancedBufferAttribute, Raycaster, Vector3 } from "three";
import { expect, it } from "vitest";
import { createPlant } from "@/game/plants/plants";
import { createIslandObjects, createPlantObjects } from "@/game/interaction/objects";
import { createIsland, PLACES } from "@/game/terrain/island";
import { createLayout } from "@/game/terrain/layout";
import { createHighlights } from "./highlights";
import { createPickScene } from "./pick-scene";

const island = createIsland(5);
const objects = createIslandObjects(island, createLayout(island, 5));
const find = (id: string) => objects.find((object) => object.id === id)!;

it("finds what is under a ray, and nothing over empty ground or sky", () => {
  const scene = createPickScene(island, objects);
  const eye = new Vector3(6, 9, 19);
  const pick = (x: number, y: number, z: number) => scene.pick(new Raycaster(eye, new Vector3(x, y, z).sub(eye).normalize()));
  expect(pick(PLACES.cottage.x, 1.6, PLACES.cottage.z)).toBe("cottage-1");
  expect(pick(PLACES.blossomTree.x, 3.8, PLACES.blossomTree.z)).toBe("blossom-tree-1");
  expect(pick(PLACES.pond.x + 0.1, 0.3, PLACES.pond.z + 0.1)).toBe("pond");
  expect(pick(-1, island.heightAt(-1, 4.6), 4.6)).toBeNull();
  expect(pick(0, 30, -20)).toBeNull();
  scene.dispose();
});

it("follows the size of something that grows", () => {
  const plants = [createPlant("sunflower", "sunflower", { x: -1, z: 4.6 }, 0)];
  const scene = createPickScene(island, createPlantObjects(island, plants));
  const top = new Vector3(-1, island.heightAt(-1, 4.6) + 1.1, 4.6);
  const foot = new Vector3(-1, island.heightAt(-1, 4.6) + 0.2, 4.6);
  const eye = new Vector3(-1, 3, 19);
  const pick = (target: Vector3) => scene.pick(new Raycaster(eye, target.clone().sub(eye).normalize()));
  expect([pick(top), pick(foot)]).toEqual(["sunflower", "sunflower"]);
  scene.resize("sunflower", 0.4);
  expect([pick(top), pick(foot)]).toEqual([null, "sunflower"]);
  scene.resize("sunflower", 1);
  expect(pick(top)).toBe("sunflower");
  scene.dispose();
});

it("fades the glow in and out on the right copies only", () => {
  const highlights = createHighlights();
  const glint = new InstancedBufferAttribute(new Float32Array(20), 1);
  highlights.attachCopies("rock", glint);
  const rock = find("rock-3");
  const run = (hovered: typeof rock | null, selected: typeof rock | null, frames = 90) => {
    for (let i = 0; i < frames; i++) highlights.update(hovered, selected, 1 / 60, false);
  };

  run(rock, null, 3);
  expect(glint.getX(2)).toBeGreaterThan(0);
  expect(glint.getX(2)).toBeLessThan(1);
  run(rock, null);
  expect(Array.from(glint.array).filter((level) => level > 0)).toEqual([1]);
  run(null, rock);
  expect(glint.getX(2)).toBeCloseTo(0.6);
  run(null, null);
  expect(Array.from(glint.array).every((level) => level === 0)).toBe(true);

  const { version } = glint;
  run(null, null);
  expect(glint.version, "nothing is uploaded while nothing changes").toBe(version);
});

it("brings a model that loads late up to the current glow", () => {
  const highlights = createHighlights();
  highlights.update(find("lantern-2"), null, 1, true);
  const glint = new InstancedBufferAttribute(new Float32Array(3), 1);
  highlights.attachCopies("lantern", glint);
  highlights.update(find("lantern-2"), null, 1, true);
  highlights.attachCopies("lantern", glint);
  expect(Array.from(glint.array)).toEqual([0, 1, 0]);
});
