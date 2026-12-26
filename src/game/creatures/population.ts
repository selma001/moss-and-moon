import type { Plant } from "@/game/plants/plants";
import { groundOf } from "@/game/terrain/ground";
import type { Decoration } from "@/game/placement/decorations";
import { clamp } from "@/lib/noise";
import { createRng } from "@/lib/random";
import type { Creature } from "./creature";
import { habitatOf, type Spot } from "./habitat";
import { CREATURE_SPECIES, CREATURE_SPECIES_IDS, type CreatureSpeciesId, type Personality, type SpotKind } from "./species";

/** Who lives on a new island. Few enough to get to know. Nimblings live on Moonrest, where nobody has been yet. */
export const FIRST_POPULATION: Record<CreatureSpeciesId, number> = { mossling: 3, lumi: 3, puffkin: 3, dewdrop: 2, nimbling: 0 };
/** Who is found on Moonrest. */
const MOONREST_POPULATION = 3;
/** The most creatures one island can hold. */
export const MAX_CREATURES = 24;

const NAMES: Record<CreatureSpeciesId, readonly string[]> = {
  mossling: ["Bracken", "Tuft", "Pip", "Fennel", "Burr", "Moss", "Acorn", "Sorrel"],
  lumi: ["Wisp", "Glimmer", "Luma", "Ember", "Halo", "Twill", "Vesper", "Iris"],
  puffkin: ["Biscuit", "Bun", "Clover", "Poppet", "Dumpling", "Marsh", "Fizz", "Peach"],
  dewdrop: ["Drip", "Pebble", "Rill", "Brook", "Misty", "Puddle", "Lapis", "Marlo"],
  nimbling: ["Cirrus", "Fleece", "Nimbus", "Cotton", "Drowse", "Haze", "Lull", "Tumble"],
};

/** The creatures of a new island, or of one saved before creatures existed. The same for the same seed. */
export function createFirstCreatures(seed: number, tick: number, plants: readonly Pick<Plant, "id" | "species" | "x" | "z">[]): Creature[] {
  const { spots } = habitatOf(seed, plants);
  const creatures: Creature[] = [];
  for (const species of CREATURE_SPECIES_IDS) creatures.push(...settle(seed, tick, species, FIRST_POPULATION[species], spots, creatures));
  return creatures;
}

/** The family that lives on Moonrest, as far as it is not among `others` yet. */
export function createMoonrestCreatures(seed: number, tick: number, plants: readonly Pick<Plant, "id" | "species" | "x" | "z">[], decorations: readonly Decoration[], others: readonly Creature[]): Creature[] {
  if (others.some(({ species }) => species === "nimbling")) return [];
  const { moonrest } = groundOf(seed).island;
  const spots = habitatOf(seed, plants, decorations, true).spots.filter(({ x, z }) => moonrest.reachAt(x, z) < 1);
  return settle(seed, tick, "nimbling", Math.min(MOONREST_POPULATION, MAX_CREATURES - others.length), spots, others);
}

/** Some creatures of one species, each with a name, a character and a place of its own. */
function settle(seed: number, tick: number, species: CreatureSpeciesId, count: number, spots: readonly Spot[], others: readonly Creature[]): Creature[] {
  const creatures: Creature[] = [];
  if (spots.length === 0) return creatures;
  const { visits, personality } = CREATURE_SPECIES[species];
  const names = [...NAMES[species]];
  const liked = Object.keys(visits) as SpotKind[];
  for (let i = 1; i <= count; i++) {
    const id = `${species}-${i}`;
    const rng = createRng(seed, `birth-${id}`);
    const vary = (value: number) => Math.round(clamp(value + rng.range(-0.14, 0.14)) * 100) / 100;
    const favorite = liked[Math.floor(rng.next() ** 1.5 * liked.length)] ?? "open";
    // Near something it likes, with room around it. Fall back to open ground, then to any free place.
    const free = spots.filter((spot) => [...others, ...creatures].every((other) => Math.hypot(other.x - spot.x, other.z - spot.z) > 1));
    const suited = free.filter((spot) => (visits[spot.kind] ?? 0) >= 1);
    const spot = [suited, free, spots].find((list) => list.length > 0)!;
    const { id: spotId, x, z, facing } = spot[Math.floor(rng.next() * spot.length)]!;
    creatures.push({
      id,
      species,
      name: names.splice(Math.floor(rng.next() * names.length), 1)[0]!,
      personality: Object.fromEntries(Object.entries(personality).map(([trait, value]) => [trait, vary(value)])) as unknown as Personality,
      favorite,
      behavior: "idle",
      activity: "looking-around",
      purpose: "visit",
      spot: spotId,
      focus: null,
      x: Math.round(x * 1000) / 1000,
      z: Math.round(z * 1000) / 1000,
      heading: Math.round(Math.atan2(facing[0] - x, facing[1] - z) * 1000) / 1000,
      path: [],
      speed: 0,
      energy: vary(0.75),
      turn: 0,
      busyUntil: tick,
      spawnedAt: tick,
      updatedAt: tick,
      // Not all at once.
      until: tick + 1 + Math.floor(rng.next() * 6),
    });
  }
  return creatures;
}
