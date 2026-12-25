import { expect, it } from "vitest";
import type { Creature } from "@/game/creatures/creature";
import { createFirstCreatures } from "@/game/creatures/population";
import { ACTIVITIES } from "@/game/creatures/species";
import { createFirstPlants } from "@/game/plants/first-plants";
import { createActionRegistry, discover, give, inspect, talk } from "./actions";
import { createCreatureObjects, describeActivity } from "./creatures";
import { createInteractionSystem, type InteractionState, NO_INTERACTION } from "./system";

const creatures = createFirstCreatures(7, 0, createFirstPlants(7, 0));
const objects = createCreatureObjects(creatures);
const [mossling] = creatures as [Creature];

it("makes every creature an object with its own name, character and secret", () => {
  expect(objects.map(({ id, kind }) => [id, kind.name])).toEqual(creatures.map(({ id, name }) => [id, name]));
  for (const { kind, moves } of objects) {
    expect(moves).toBe(true);
    expect(kind).toMatchObject({ category: "creature", actions: ["talk", "inspect", "give", "discover"] });
    expect(kind.secret).toContain(kind.name);
  }
  expect(new Set(objects.map(({ kind }) => kind.label))).toEqual(new Set(["Mossling", "Lumi", "Puffkin", "Dewdrop"]));
});

it("has words for everything a creature can do", () => {
  for (const activity of ACTIVITIES) {
    expect(describeActivity({ ...mossling, activity, focus: null }, creatures)).toMatch(/^[A-Z][a-z ]+$/);
    expect(describeActivity({ ...mossling, activity, focus: "daisy-2" }, creatures)).not.toContain("something");
  }
  expect(describeActivity({ ...mossling, activity: "studying", focus: "toadstool-1" }, creatures)).toMatch(/^Studying the /);
  expect(describeActivity({ ...mossling, activity: "greeting", focus: "player" }, creatures)).toBe("Greeting you");
  expect(describeActivity({ ...mossling, activity: "greeting", focus: creatures[4]!.id }, creatures)).toBe(`Greeting ${creatures[4]!.name}`);
  expect(describeActivity({ ...mossling, activity: "heading-over", purpose: "sleep" }, creatures)).toBe("Looking for a place to sleep");
});

it("answers Inspect with what the creature is doing", () => {
  let state: InteractionState = NO_INTERACTION;
  let now: Creature = { ...mossling, activity: "sleeping" };
  const system = createInteractionSystem({ actions: createActionRegistry([inspect, give, discover, talk]), isNight: () => false, isDiscovered: () => false, onDiscover: () => {}, creatureOf: () => now, output: (next) => void (state = next) });
  system.register(objects);
  system.select(mossling.id);
  system.perform("inspect");
  expect(JSON.stringify(state)).toContain("mossy stone");
  now = { ...mossling, activity: "strolling" };
  system.perform("inspect");
  expect(JSON.stringify(state)).toContain("Moss covers it");
});
