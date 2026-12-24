import { describe, expect, it } from "vitest";
import type { Environment } from "@/game/environment/environment";
import { SEASON_EFFECTS } from "@/game/environment/seasons";
import { createFirstPlants } from "@/game/plants/first-plants";
import { advanceWorld } from "@/game/simulation/engine";
import { createWorld, type WorldState } from "@/game/world/world";
import { meetPlayer, stepCreatures, type Surroundings } from "./behavior";
import { type Creature, destinationOf, energyAt, lengthOf, whereaboutsAt } from "./creature";
import { habitatOf, isOnBridge } from "./habitat";
import { createFirstCreatures, FIRST_POPULATION, MAX_CREATURES } from "./population";
import { type Behavior, CREATURE_SPECIES, CREATURE_SPECIES_IDS, type CreatureSpeciesId } from "./species";

const SEED = 7;
const plants = createFirstPlants(SEED, 0);
const habitat = habitatOf(SEED, plants);
const NOON: Environment = { sunlight: 1, night: 0, rain: 0, wind: 0.5, warmth: 0.72, season: SEASON_EFFECTS.spring };
const NIGHT: Environment = { ...NOON, sunlight: 0, night: 1 };
const RAIN: Environment = { ...NOON, sunlight: 0.5, rain: 1 };

const first = () => createFirstCreatures(SEED, 0, plants);
const around = (tick: number, environment = NOON): Surroundings => ({ seed: SEED, tick, habitat, environment: () => environment, plants });

/** Lets creatures live for a while in unchanging conditions, and calls back after every step. */
function live(creatures: readonly Creature[], ticks: number, environment = NOON, look?: (creatures: readonly Creature[], tick: number) => void) {
  for (let tick = 1; tick <= ticks; tick++) {
    creatures = stepCreatures(creatures, around(tick, environment));
    look?.(creatures, tick);
  }
  return creatures;
}

/** Share of time each species spends on each activity. */
function habits(environment: Environment, ticks = 1500) {
  const time = Object.fromEntries(CREATURE_SPECIES_IDS.map((id) => [id, {} as Record<string, number>])) as Record<CreatureSpeciesId, Record<string, number>>;
  live(first(), ticks, environment, (creatures) => {
    for (const { species, activity } of creatures) time[species][activity] = (time[species][activity] ?? 0) + 1 / (ticks * FIRST_POPULATION[species]);
  });
  return (species: CreatureSpeciesId, activity: string) => time[species][activity] ?? 0;
}

describe("population", () => {
  it("is the same for the same seed and different for another", () => {
    expect(first()).toEqual(first());
    expect(createFirstCreatures(8, 0, plants)).not.toEqual(first());
  });

  it("brings a few of every species, each somebody of its own", () => {
    const creatures = first();
    for (const species of CREATURE_SPECIES_IDS) expect(creatures.filter((creature) => creature.species === species)).toHaveLength(FIRST_POPULATION[species]);
    expect(creatures.length).toBeLessThanOrEqual(MAX_CREATURES);
    expect(new Set(creatures.map(({ id }) => id)).size).toBe(creatures.length);
    expect(new Set(creatures.map(({ name }) => name)).size).toBe(creatures.length);
    expect(new Set(creatures.map(({ personality }) => JSON.stringify(personality))).size).toBe(creatures.length);
  });

  it.each([1, 7, 42, 1234, 2728666226])("settles apart from each other, on solid ground (seed %i)", (seed) => {
    const grown = createFirstPlants(seed, 0);
    const creatures = createFirstCreatures(seed, 0, grown);
    const home = habitatOf(seed, grown);
    creatures.forEach((creature, i) => {
      expect(home.isWalkable(creature.x, creature.z)).toBe(true);
      for (const other of creatures.slice(0, i)) expect(Math.hypot(other.x - creature.x, other.z - creature.z)).toBeGreaterThan(0.6);
    });
  });
});

describe("habitat", () => {
  it("offers every kind of place, all of them reachable and none on the bridge", () => {
    const kinds = new Set(habitat.spots.map(({ kind }) => kind));
    expect([...kinds].sort()).toEqual(["curiosity", "flower", "glow", "mushroom", "open", "plant", "stone", "tree", "water"]);
    for (const spot of habitat.spots) {
      expect(isOnBridge(spot.x, spot.z)).toBe(false);
      expect(habitat.routeTo(spot, -0.2, 0.95), spot.id).not.toBeNull();
    }
  });

  it("keeps creatures out of the cottage, the pond and the sky", () => {
    expect(habitat.isWalkable(-2.4, -1.2)).toBe(false);
    expect(habitat.isWalkable(1.9, 2)).toBe(false);
    expect(habitat.isWalkable(30, 0)).toBe(false);
  });

  it("finds a way across the stream and around obstacles", () => {
    const start = habitat.spots.find(({ kind, x, z }) => kind === "open" && x < 0 && z > 0)!;
    for (const spot of habitat.spots) {
      const route = habitat.routeTo(spot, start.x, start.z)!;
      expect(route[0]).toEqual([start.x, start.z]);
      expect(route.at(-1)).toEqual([spot.x, spot.z]);
      expect(lengthOf(route)).toBeLessThan(25);
    }
  });

  it("returns lost creatures to solid ground", () => {
    for (const [x, z] of [[1.9, 2], [-2.4, -1.2], [11, 11]] as const) expect(habitat.isWalkable(...habitat.nearestWalkable(x, z))).toBe(true);
  });
});

describe("movement", () => {
  it("is smooth: no jumps, no leaving the ground they can walk on", () => {
    let creatures: readonly Creature[] = first();
    let travelled = 0;
    for (let tick = 1; tick <= 900; tick++) {
      const before = creatures.map((creature) => whereaboutsAt(creature, tick));
      creatures = stepCreatures(creatures, around(tick));
      creatures.forEach((creature, i) => {
        // A new plan starts exactly where the old one was at that moment.
        const at = whereaboutsAt(creature, tick);
        expect(Math.hypot(at.x - before[i]!.x, at.z - before[i]!.z)).toBeLessThan(0.005);
        for (let part = 0; part < 1; part += 0.25) {
          const [a, b] = [whereaboutsAt(creature, tick + part), whereaboutsAt(creature, tick + part + 0.25)];
          const moved = Math.hypot(b.x - a.x, b.z - a.z);
          travelled += moved;
          expect(moved).toBeLessThan(0.5);
          const [x, z] = habitat.nearestWalkable(b.x, b.z);
          expect(Math.hypot(x - b.x, z - b.z), `${creature.id} at ${b.x}, ${b.z}`).toBeLessThan(0.2);
        }
      });
    }
    expect(travelled).toBeGreaterThan(200);
  });

  it("never plans to stop where somebody else stands", () => {
    live(first(), 1500, NOON, (creatures) => {
      const still = creatures.filter(({ path }) => path.length === 0);
      still.forEach((creature, i) => {
        for (const other of still.slice(0, i)) expect(Math.hypot(other.x - creature.x, other.z - creature.z)).toBeGreaterThan(0.39);
      });
    });
  });

  it("does not depend on how often it is looked at", () => {
    const walker = live(first(), 60).find(({ path }) => path.length > 0)!;
    const at = whereaboutsAt(walker, walker.updatedAt + 1.7);
    for (let t = 0; t < 1.7; t += 0.016) whereaboutsAt(walker, walker.updatedAt + t);
    expect(whereaboutsAt(walker, walker.updatedAt + 1.7)).toEqual(at);
    const end = whereaboutsAt(walker, walker.until);
    const goal = destinationOf(walker);
    expect(Math.hypot(end.x - goal[0], end.z - goal[1])).toBeLessThan(1e-6);
    expect(end.isMoving).toBe(false);
  });
});

describe("behavior", () => {
  it("only ever follows a transition its species allows", () => {
    // Needs, meetings and arrivals may interrupt the table; everything else must be in it.
    const anytime: Behavior[] = ["approach", "sleep", "wake", "rest", "idle", "wander"];
    let before: readonly Creature[] = first();
    live(before, 1500, NOON, (creatures) => {
      creatures.forEach((creature, i) => {
        const last = before[i]!;
        if (creature === last || creature.activity === "greeting" || creature.behavior === last.behavior) return;
        if (creature.activity === "bouncing" || creature.activity === "tumbling" || creature.activity === "splashing" || last.behavior === "approach" || anytime.includes(creature.behavior)) return;
        expect(Object.keys(CREATURE_SPECIES[creature.species].next[last.behavior] ?? {}), `${creature.id}: ${last.behavior} → ${creature.behavior}`).toContain(creature.behavior);
      });
      before = creatures;
    });
  });

  it("gives every species its own way to spend a sunny day", () => {
    const share = habits(NOON);
    expect(share("mossling", "studying")).toBeGreaterThan(0.1);
    expect(share("mossling", "exploring")).toBeGreaterThan(share("puffkin", "exploring"));
    expect(share("puffkin", "bouncing")).toBeGreaterThan(0.15);
    expect(share("dewdrop", "resting")).toBeGreaterThan(0.2);
    expect(share("dewdrop", "splashing")).toBeGreaterThan(0.08);
    expect(share("lumi", "sleeping")).toBeGreaterThan(0.8);
  });

  it("leaves the night to the Lumis", () => {
    const share = habits(NIGHT);
    expect(share("lumi", "sleeping")).toBeLessThan(0.3);
    expect(share("lumi", "glowing")).toBeGreaterThan(0.1);
    for (const species of ["mossling", "puffkin", "dewdrop"] as const) expect(share(species, "sleeping")).toBeGreaterThan(0.8);
  });

  it("sends most of them under the trees when it rains, but not the Dewdrops", () => {
    const share = habits(RAIN);
    expect(share("mossling", "sheltering")).toBeGreaterThan(0.3);
    expect(share("puffkin", "sheltering")).toBeGreaterThan(0.25);
    expect(share("dewdrop", "sheltering")).toBe(0);
  });

  it("takes them to places that suit their kind", () => {
    const visits: Record<string, Record<string, number>> = {};
    const count = (creatures: readonly Creature[]) =>
      creatures.forEach(({ species, spot, path }) => {
        const kind = spot && path.length === 0 && habitat.spotById(spot)?.kind;
        if (kind) ((visits[species] ??= {})[kind] = (visits[species]![kind] ?? 0) + 1);
      });
    live(first(), 1500, NOON, count);
    const favorite = (species: string) => Object.entries(visits[species]!).sort((a, b) => b[1] - a[1])[0]![0];
    expect(favorite("dewdrop")).toBe("water");
    expect(["flower", "open"]).toContain(favorite("puffkin"));
    expect((visits.mossling!.mushroom ?? 0) + (visits.mossling!.plant ?? 0) + (visits.mossling!.flower ?? 0)).toBeGreaterThan(visits.mossling!.open ?? 0);
  });

  it("stays off the windy edges in a storm", () => {
    const exposed = (wind: number) => {
      let total = 0;
      live(first(), 1200, { ...NOON, wind }, (creatures) => creatures.forEach(({ spot }) => (total += (spot && habitat.spotById(spot)?.exposure) || 0)));
      return total;
    };
    expect(exposed(2)).toBeLessThan(exposed(0.5));
  });

  it("lets a tired creature sleep until it has recovered", () => {
    const tired = first().map((creature) => ({ ...creature, energy: 0.02 }));
    const slept = new Set<string>();
    live(tired, 300, NOON, (all, tick) =>
      all.forEach((creature) => {
        if (creature.behavior === "sleep") slept.add(creature.id);
        if (creature.behavior === "wake" && creature.updatedAt === tick) expect(energyAt(creature, tick)).toBeGreaterThan(0.55);
      }),
    );
    expect(slept.size).toBe(tired.length);
  });

  it("makes sociable creatures greet each other when they cross paths", () => {
    const greeted = new Set<string>();
    live(first(), 2000, NOON, (creatures) =>
      creatures.forEach(({ id, focus }) => {
        const friend = creatures.find((other) => other.id === focus);
        if (!friend) return;
        greeted.add(id);
        expect(friend.id).not.toBe(id);
      }),
    );
    expect(greeted.size).toBeGreaterThan(3);
  });
});

describe("meeting the player", () => {
  const viewer = { x: 0, z: 12 };
  const awake = (species: CreatureSpeciesId, change: Partial<Creature> = {}): Creature => ({ ...first().find((creature) => creature.species === species)!, ...change });

  it("makes friendly creatures turn around and say hello", () => {
    const creature = meetPlayer(awake("puffkin"), viewer, around(50), []);
    expect(creature).toMatchObject({ activity: "greeting", focus: "player", updatedAt: 50 });
    expect(Math.cos(creature.heading)).toBeGreaterThan(0.5);
  });

  it("makes shy creatures slip away and hide", () => {
    let creature = meetPlayer(awake("lumi"), viewer, around(50, NIGHT), []);
    expect(creature).toMatchObject({ behavior: "flee", purpose: "hide" });
    expect(lengthOf(creature.path)).toBeGreaterThan(1);
    [creature] = stepCreatures([creature], around(creature.until, NIGHT)) as [Creature];
    expect(creature).toMatchObject({ behavior: "rest", activity: "hiding" });
  });

  it("lets sleeping creatures sleep, and nobody is startled twice in a row", () => {
    const sleeper = awake("mossling", { behavior: "sleep", activity: "sleeping" });
    expect(meetPlayer(sleeper, viewer, around(50), [])).toBe(sleeper);
    const met = meetPlayer(awake("puffkin"), viewer, around(50), []);
    expect(meetPlayer(met, viewer, around(52), [])).toBe(met);
  });
});

describe("in the world", () => {
  const HOUR = 3_600_000;
  const run = (world: WorldState, now: number) => advanceWorld(world, now).world;

  it("lives the same life in one leap as in many small steps", () => {
    const world = createWorld(SEED, 0);
    let steps = world;
    for (let now = 700; now < 1_500_000; now += 1700) steps = run(steps, now);
    const last = steps.lastSimulatedAt;
    expect(run(world, last).creatures).toEqual(steps.creatures);
  });

  it("comes through the longest absence with everyone present, rested and free to move", () => {
    const world = createWorld(SEED, 0);
    const later = run(world, 100 * HOUR);
    expect(later.tick).toBe(8 * 3600);
    expect(later.creatures.map(({ id, name }) => [id, name])).toEqual(world.creatures.map(({ id, name }) => [id, name]));
    for (const creature of later.creatures) {
      expect(creature.until).toBeGreaterThan(later.tick);
      expect(creature.until - creature.updatedAt).toBeLessThanOrEqual(400);
      expect(creature.spawnedAt).toBe(0);
    }
    const next = run(later, later.lastSimulatedAt + 400_000);
    expect(next.creatures.every((creature, i) => creature.turn > later.creatures[i]!.turn)).toBe(true);
  });

  it("frees a creature that was left inside something", () => {
    const world = createWorld(SEED, 0);
    const stuck = { ...world, creatures: world.creatures.map((creature) => ({ ...creature, x: 1.9, z: 2 })) };
    const { creatures } = run(stuck, 60_000);
    creatures.forEach((creature) => expect(habitat.isWalkable(...destinationOf(creature))).toBe(true));
  });
});
