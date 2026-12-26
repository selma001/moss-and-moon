import type { Environment } from "@/game/environment/environment";
import { type Friendship, fondnessBetween } from "@/game/friendship/friendships";
import type { Plant } from "@/game/plants/plants";
import type { Patch } from "@/game/placement/decorations";
import type { Point } from "@/game/terrain/island";
import { clamp } from "@/lib/noise";
import { createRng, type Rng } from "@/lib/random";
import { type Creature, destinationOf, energyAt, headingTo, lengthOf, travelTime, whereaboutsAt } from "./creature";
import type { Habitat, Spot } from "./habitat";
import { type Behavior, CREATURE_SPECIES, type SpotKind } from "./species";

/** What creatures can perceive. Built once per step, and never changed by them. */
export interface Surroundings {
  seed: number;
  tick: number;
  habitat: Habitat;
  /** Worked out only when a creature has something to decide. */
  environment: () => Environment;
  plants: readonly Plant[];
  /** Who knows whom. Left out, everyone is a stranger. */
  friendships?: readonly Friendship[] | undefined;
}

/** Room kept between two creatures that stand still. */
export const ELBOW_ROOM = 0.62;
const SLEEPY = 0.35;
const RESTED = 0.5;
const WET = 0.4;
/** Nobody stops this close to another. */
const TOO_CLOSE = 0.4;
/** Creatures closer than this notice each other in passing. */
const MEETING_DISTANCE = 0.62;

const round = (value: number) => Math.round(value * 1000) / 1000;

function weightedPick<T>(rng: Rng, options: readonly (readonly [T, number])[]): T | undefined {
  const total = options.reduce((sum, [, weight]) => sum + weight, 0);
  let left = rng.next() * total;
  for (const [option, weight] of options) {
    left -= weight;
    if (left < 0) return option;
  }
  return total > 0 ? options.findLast(([, weight]) => weight > 0)?.[0] : undefined;
}

/** Cuts the corners of a route, so nobody turns on the spot in the middle of a walk. */
function softenCorners(route: readonly Point[]): Point[] {
  const path: Point[] = [route[0]!];
  for (let i = 1; i < route.length - 1; i++) {
    const [a, b, c] = [route[i - 1]!, route[i]!, route[i + 1]!];
    const [before, after] = [Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1])];
    const cut = Math.min(0.22, before * 0.4, after * 0.4);
    const [from, to]: [Point, Point] = [
      [b[0] + ((a[0] - b[0]) / before) * cut, b[1] + ((a[1] - b[1]) / before) * cut],
      [b[0] + ((c[0] - b[0]) / after) * cut, b[1] + ((c[1] - b[1]) / after) * cut],
    ];
    for (const t of [0, 1 / 3, 2 / 3, 1]) {
      const [p, q, r] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
      path.push([p * from[0] + q * b[0] + r * to[0], p * from[1] + q * b[1] + r * to[1]]);
    }
  }
  path.push(route.at(-1)!);
  return path.map(([x, z]) => [round(x), round(z)]);
}

/** Ends the current plan at this moment. Whatever comes next starts from here. */
function settle(creature: Creature, tick: number): Creature {
  const { x, z, heading } = whereaboutsAt(creature, tick);
  return { ...creature, x: round(x), z: round(z), heading: round(heading), path: [], energy: round(energyAt(creature, tick)), turn: creature.turn + 1, updatedAt: tick, until: tick };
}

const facing = (creature: Creature, [x, z]: Point) => ({ heading: round(headingTo(creature.x, creature.z, x, z)) });

/** Where somebody else is, or is about to be. */
interface Neighbor {
  x: number;
  z: number;
  /** How welcome its company is, from 0 up: family counts, and so does friendship. */
  company: number;
}

/** How much a creature would like to be at a spot right now. */
function appealOf(creature: Creature, spot: Spot, taste: number, { habitat, environment, plants }: Surroundings, neighbors: readonly Neighbor[]): number {
  let company = 0;
  for (const { x, z, company: welcome } of neighbors) {
    const distance = Math.hypot(x - spot.x, z - spot.z);
    if (distance < ELBOW_ROOM) return 0;
    if (distance < 1.4) company += welcome;
  }
  const { wind, rain, warmth, season } = environment();
  let appeal = taste;
  if (spot.kind === creature.favorite) appeal *= 1.7;
  if (spot.kind === "flower") appeal *= 0.4 + 0.6 * season.bloom;
  if (spot.kind === "plant" || spot.kind === "glow") {
    const stage = plants.find(({ id }) => id === spot.objectId)?.stage;
    if (stage) appeal *= { seed: 0.3, sprout: 0.6, young: 0.8, mature: 1, flowering: 2 }[stage];
  }
  // Nobody lingers on a windy ridge, and cover is worth more in the wet and the cold.
  appeal *= 1 - 0.6 * spot.exposure * clamp(wind - 1);
  appeal *= 1 + spot.shelter * ((CREATURE_SPECIES[creature.species].enjoysRain ? 0 : 2 * rain) + (warmth < 0.3 ? 1 : 0));
  if (spot.isHidden) appeal *= 0.35;
  // It has just been there.
  const last = creature.spot === null ? undefined : habitat.spotById(creature.spot);
  if (last && last.objectId !== null && last.objectId === spot.objectId) appeal *= 0.3;
  // Company is pleasant, for those who like it.
  return appeal * (1 + company * creature.personality.sociability);
}

type Tastes = Partial<Record<SpotKind, number>>;

function chooseSpot(creature: Creature, tastes: Tastes, around: Surroundings, others: readonly Creature[], rng: Rng, distanceAppeal: (distance: number) => number): Spot | undefined {
  const neighbors = others.flatMap((other) => {
    if (other.id === creature.id) return [];
    const [x, z] = destinationOf(other);
    return [{ x, z, company: (other.species === creature.species ? 1 : 0) + 1.5 * fondnessBetween(around.friendships ?? [], creature.id, other.id) }];
  });
  const options: [Spot, number][] = [];
  for (const spot of around.habitat.spots) {
    const taste = tastes[spot.kind];
    if (!taste || spot.id === creature.spot) continue;
    const near = distanceAppeal(Math.hypot(spot.x - creature.x, spot.z - creature.z));
    if (near > 0.001) options.push([spot, near * appealOf(creature, spot, taste, around, neighbors)]);
  }
  return weightedPick(rng, options);
}

/** Sets off for a spot, or stays put if there is no way there. */
function travel(creature: Creature, behavior: Behavior, spot: Spot, around: Surroundings, change: Partial<Creature> = {}): Creature | undefined {
  const route = around.habitat.routeTo(spot, creature.x, creature.z);
  if (!route) return undefined;
  const path = softenCorners(route);
  const speed = round(CREATURE_SPECIES[creature.species].speed * (0.85 + 0.3 * creature.personality.liveliness) * (behavior === "flee" ? 1.9 : behavior === "wander" ? 0.85 : 1));
  const activity = ({ wander: "strolling", explore: "exploring", flee: "fleeing" } as const)[behavior as "wander"] ?? "heading-over";
  const end: Creature = { ...creature, x: path.at(-1)![0], z: path.at(-1)![1] };
  return {
    ...creature,
    behavior,
    activity,
    purpose: "visit",
    spot: spot.id,
    focus: spot.objectId,
    ...facing(end, spot.facing),
    path,
    speed,
    until: creature.updatedAt + travelTime(lengthOf(path), speed),
    ...change,
  };
}

function stay(creature: Creature, behavior: Behavior, activity: Creature["activity"], seconds: number, change: Partial<Creature> = {}): Creature {
  return { ...creature, behavior, activity, path: [], until: creature.updatedAt + Math.max(Math.round(seconds), 1), ...change };
}

/** Starts a behavior. Returns undefined when it is impossible right now, such as with nowhere to go. */
function begin(behavior: Behavior, creature: Creature, around: Surroundings, others: readonly Creature[], rng: Rng): Creature | undefined {
  const species = CREATURE_SPECIES[creature.species];
  const { liveliness } = creature.personality;
  const pace = 1.35 - 0.7 * liveliness;
  const spot = creature.spot === null ? undefined : around.habitat.spotById(creature.spot);
  const nearby = (distance: number) => Math.exp(-distance / species.range) * clamp(distance / 0.8);

  switch (behavior) {
    case "idle":
      return stay(creature, "idle", "looking-around", rng.range(3, 6) * pace, { focus: null, heading: round(creature.heading + rng.range(-1, 1)) });
    case "notice": {
      const target = chooseSpot(creature, species.visits, around, others, rng, nearby);
      return target && stay(creature, "notice", "noticing", 2, { spot: target.id, focus: target.objectId, purpose: "visit", ...facing(creature, target.facing) });
    }
    case "approach": {
      // Something it has just noticed, or else something it feels like seeing.
      const target = creature.behavior === "notice" ? spot : chooseSpot(creature, species.visits, around, others, rng, nearby);
      return target && travel(creature, "approach", target, around);
    }
    case "interact":
      return stay(creature, "interact", (spot && species.interacts[spot.kind]) ?? species.interacts.otherwise, rng.range(...species.lasts.interact), spot && facing(creature, spot.facing));
    case "wander": {
      const target = chooseSpot(creature, { open: 1 }, around, others, rng, (distance) => (distance < 0.7 ? 0 : Math.exp(-distance / 1.6)));
      return target && travel(creature, "wander", target, around);
    }
    case "explore": {
      const target = chooseSpot(creature, { ...species.visits, open: 2 }, around, others, rng, (distance) => (distance < 3 ? 0 : Math.exp(-(distance - 3) / 3)));
      return target && travel(creature, "explore", target, around);
    }
    case "play": {
      const suits = spot && (species.plays[spot.kind] ?? 0) > 0;
      if (suits) return stay(creature, "play", species.playing, rng.range(...species.lasts.play));
      const target = chooseSpot(creature, species.plays, around, others, rng, nearby);
      return target && travel(creature, "approach", target, around, { purpose: "play" });
    }
    case "rest":
      return stay(creature, "rest", "resting", rng.range(...species.lasts.rest) * pace, { purpose: "rest", focus: null });
    case "sleep":
      return stay(creature, "sleep", "sleeping", rng.range(50, 90), { purpose: "sleep", focus: null });
    case "wake":
      return stay(creature, "wake", "waking", 4, { focus: null });
    case "flee":
      return undefined;
  }
}

/** Sleep and shelter come before everything else. */
function answerNeeds(creature: Creature, around: Surroundings, others: readonly Creature[], rng: Rng): Creature | undefined {
  const species = CREATURE_SPECIES[creature.species];
  const environment = around.environment();
  const awake = species.awake(environment);

  if (creature.behavior === "sleep") return awake < RESTED || creature.energy < 0.6 ? begin("sleep", creature, around, others, rng) : begin("wake", creature, around, others, rng);
  if (awake < SLEEPY || creature.energy < 0.1) {
    const bed = chooseSpot(creature, species.sleeps, around, others, rng, (distance) => Math.exp(-distance / 2.5));
    return (bed && travel(creature, "approach", bed, around, { purpose: "sleep", focus: null })) ?? begin("sleep", creature, around, others, rng);
  }
  if (environment.rain > WET && !species.enjoysRain) {
    if (creature.activity === "sheltering") return rng.next() < 0.85 ? stay(creature, "rest", "sheltering", rng.range(12, 22), { purpose: "shelter" }) : undefined;
    // Playful ones do not mind a few drops.
    if (rng.next() > creature.personality.playfulness * 0.4) {
      const roof = chooseSpot(creature, { tree: 1, curiosity: 0.8 }, around, others, rng, (distance) => Math.exp(-distance / 1.8));
      if (roof && roof.shelter > 0.4) return travel(creature, "approach", roof, around, { purpose: "shelter", focus: null });
    }
  }
  return undefined;
}

/** How character and mood tilt the choice between behaviors. */
function inclination(behavior: Behavior, { personality, energy }: Creature): number {
  const { curiosity, playfulness, liveliness } = personality;
  switch (behavior) {
    case "notice":
    case "approach":
      return 0.5 + curiosity;
    case "explore":
      return (0.3 + curiosity) * (0.5 + liveliness) * (0.4 + energy);
    case "wander":
      return 0.5 + liveliness;
    case "play":
      return energy < 0.3 ? 0.1 : 0.3 + 1.3 * playfulness;
    case "rest":
      return (1.5 - liveliness) * (1.6 - 1.2 * energy);
    default:
      return 1;
  }
}

const isTooCloseTo = (x: number, z: number, others: readonly Creature[], ...except: string[]) =>
  others.some((other) => other.path.length === 0 && !except.includes(other.id) && Math.hypot(other.x - x, other.z - z) < TOO_CLOSE);

const isInTheWay = ({ id, x, z }: Creature, { habitat }: Surroundings, others: readonly Creature[]) =>
  !habitat.isWalkable(x, z) || habitat.isOnBridge(x, z) || isTooCloseTo(x, z, others, id);

/** The state machine. Called when a plan has run its course. */
function decide(finished: Creature, around: Surroundings, others: readonly Creature[]): Creature {
  const creature = settle(finished, around.tick);
  const rng = createRng(around.seed, `${creature.id}-${creature.turn}`);
  // In somebody's way, on the bridge, or inside something that was not there before: walk off first.
  if (isInTheWay(creature, around, others)) {
    const aside = begin("wander", creature, around, others, rng);
    if (aside) return aside;
  }

  if (creature.behavior === "approach" || creature.behavior === "flee") {
    const arrival = { visit: "interact", play: "play", rest: "rest", shelter: "rest", sleep: "sleep", hide: "rest" } as const;
    const arrived = begin(arrival[creature.purpose], creature, around, others, rng);
    if (arrived && creature.purpose === "shelter") return { ...arrived, activity: "sheltering", purpose: "shelter" };
    if (arrived && creature.purpose === "hide") return { ...arrived, activity: "hiding", purpose: "hide" };
    if (arrived) return arrived;
  }
  const urgent = answerNeeds(creature, around, others, rng);
  if (urgent) return urgent;

  const options = Object.entries(CREATURE_SPECIES[creature.species].next[creature.behavior] ?? { idle: 1 }).map(
    ([behavior, weight]) => [behavior as Behavior, weight * inclination(behavior as Behavior, creature)] as const,
  );
  const chosen = weightedPick(rng, options);
  return (chosen && begin(chosen, creature, around, others, rng)) ?? begin("idle", creature, around, others, rng)!;
}

const CAN_BE_GREETED: ReadonlySet<Behavior> = new Set(["idle", "wander", "explore", "rest", "interact", "play", "approach"]);
const isOpenToCompany = (creature: Creature, tick: number) =>
  tick >= creature.busyUntil && CAN_BE_GREETED.has(creature.behavior) && (creature.purpose === "visit" || creature.purpose === "play" || creature.purpose === "rest");

/** Two creatures cross paths: they stop for a greeting or a game, or pass each other by. */
function meetEachOther(a: Creature, b: Creature, { seed, tick, friendships = [] }: Surroundings): [Creature, Creature] {
  const rng = createRng(seed, `${a.id}-${b.id}-${tick}`);
  // Friends hardly ever pass each other by.
  if (rng.next() > (a.personality.sociability + b.personality.sociability) / 2 + 0.4 * fondnessBetween(friendships, a.id, b.id)) return [{ ...a, busyUntil: tick + 12 }, { ...b, busyUntil: tick + 12 }];
  const seconds = rng.range(4, 7);
  const isGame = a.personality.playfulness + b.personality.playfulness > 1.25 && rng.next() < 0.7;
  const [first, second] = [settle(a, tick), settle(b, tick)];
  const join = (creature: Creature, other: Creature) =>
    stay(creature, isGame ? "play" : "interact", isGame ? CREATURE_SPECIES[creature.species].playing : "greeting", isGame ? seconds + 3 : seconds, {
      purpose: "visit",
      spot: null,
      focus: other.id,
      busyUntil: tick + 70,
      ...facing(creature, [other.x, other.z]),
    });
  return [join(first, second), join(second, first)];
}

/** Anyone standing where something was just put, or about to walk through it, stops and thinks again. */
export function makeRoom(creatures: readonly Creature[], patches: readonly Patch[], { seed, tick }: Pick<Surroundings, "seed" | "tick">): readonly Creature[] {
  const isTaken = ([x, z]: Point) => patches.some((patch) => (x - patch.x) ** 2 + (z - patch.z) ** 2 < (patch.radius + 0.16) ** 2);
  return creatures.map((creature) => {
    const { x, z } = whereaboutsAt(creature, tick);
    let isAffected = isTaken([x, z]);
    for (let ahead = tick; !isAffected && creature.path.length > 0 && ahead < creature.until; ahead += 0.25) {
      const next = whereaboutsAt(creature, ahead);
      isAffected = isTaken([next.x, next.z]);
    }
    if (!isAffected) return creature;
    const rng = createRng(seed, `${creature.id}-aside-${tick}`);
    return stay(settle(creature, tick), "idle", "looking-around", rng.range(1, 2), { purpose: "visit", spot: null, focus: null });
  });
}

/** One tick for every creature. Returns the same list when nobody changed plans. */
export function stepCreatures(creatures: readonly Creature[], around: Surroundings): readonly Creature[] {
  const { tick } = around;
  let next: Creature[] | undefined;
  for (let i = 0; i < creatures.length; i++) {
    if (creatures[i]!.until <= tick) (next ??= [...creatures])[i] = decide(creatures[i]!, around, next);
  }

  const now = next ?? creatures;
  if (!now.some((creature) => creature.path.length > 0 && isOpenToCompany(creature, tick))) return now;
  const places = now.map((creature) => whereaboutsAt(creature, tick));
  for (let i = 0; i < now.length; i++) {
    const mover = now[i]!;
    if (mover.path.length === 0 || !isOpenToCompany(mover, tick)) continue;
    const at = places[i]!;
    for (let j = 0; j < now.length; j++) {
      const other = now[j]!;
      if (j === i || !isOpenToCompany(other, tick)) continue;
      const there = places[j]!;
      const distance = Math.hypot(there.x - at.x, there.z - at.z);
      if (distance > MEETING_DISTANCE || distance < TOO_CLOSE) continue;
      // Never stop where there is no room to stand, such as on the bridge.
      if (!around.habitat.isWalkable(at.x, at.z) || around.habitat.isOnBridge(at.x, at.z) || around.habitat.isOnBridge(there.x, there.z)) continue;
      if (isTooCloseTo(at.x, at.z, now, mover.id, other.id) || isTooCloseTo(there.x, there.z, now, mover.id, other.id)) continue;
      next ??= [...creatures];
      [next[i], next[j]] = meetEachOther(mover, other, around);
      return next;
    }
  }
  return now;
}

/** Shyness above which a creature slips away from the player, and how much of it full trust takes away. */
const TIMID = 0.6;
const TRUST = 0.5;

/**
 * The player turns to a creature. Friendly ones look back, shy ones slip away until they trust the
 * player, good friends make a little celebration of it, and sleeping ones sleep on. `warmth` is how
 * fond this one is of the player, from 0 to 1.
 */
export function meetPlayer(creature: Creature, viewer: { x: number; z: number }, around: Surroundings, others: readonly Creature[], { warmth = 0, isGoodFriend = false } = {}): Creature {
  const { tick } = around;
  if (creature.behavior === "sleep" || creature.behavior === "flee" || tick < creature.busyUntil || creature.purpose === "sleep") return creature;
  const here = settle(creature, tick);
  const rng = createRng(around.seed, `${creature.id}-${here.turn}`);
  if (creature.personality.shyness - TRUST * warmth > TIMID) {
    const tastes = CREATURE_SPECIES[creature.species].sleeps;
    const refuge = chooseSpot(here, tastes, around, others, rng, (distance) => (distance < 1.5 ? 0 : Math.exp(-(distance - 1.5) / 1.5)));
    const escape = refuge && travel(here, "flee", refuge, around, { purpose: "hide", focus: null, busyUntil: tick + 45 });
    if (escape) return escape;
  }
  const { behavior } = creature;
  const { welcome } = CREATURE_SPECIES[creature.species];
  if (isGoodFriend && behavior !== "rest" && welcome !== "greeting") return stay(here, "play", welcome, 6, { purpose: "visit", focus: "player", busyUntil: tick + 12, ...facing(here, [viewer.x, viewer.z]) });
  // Someone at rest only lifts its head.
  return stay(here, behavior === "rest" ? "rest" : "interact", "greeting", 5, { purpose: "visit", focus: "player", busyUntil: tick + 12, ...facing(here, [viewer.x, viewer.z]) });
}

/** Deep in conversation: it stays where it is, turned to the player, for as long as they keep talking. */
export function listen(creature: Creature, viewer: { x: number; z: number }, tick: number): Creature {
  const here = settle(creature, tick);
  return stay(here, creature.behavior === "rest" ? "rest" : "interact", "greeting", 25, { purpose: "visit", focus: "player", busyUntil: tick + 12, ...facing(here, [viewer.x, viewer.z]) });
}

/** The player gave it something. It stops where it is and shows what it thinks of it. */
export function receiveGift(creature: Creature, isDelighted: boolean, tick: number): Creature {
  const { welcome } = CREATURE_SPECIES[creature.species];
  const isPlayful = isDelighted && welcome !== "greeting";
  return stay(settle(creature, tick), isPlayful ? "play" : "interact", isPlayful ? welcome : "greeting", isDelighted ? 8 : 5, { purpose: "visit", focus: "player", busyUntil: tick + 12 });
}
