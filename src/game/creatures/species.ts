import type { Environment } from "@/game/environment/environment";
import { clamp } from "@/lib/noise";

export const CREATURE_SPECIES_IDS = ["mossling", "lumi", "puffkin", "dewdrop", "nimbling"] as const;
export type CreatureSpeciesId = (typeof CREATURE_SPECIES_IDS)[number];

export const BEHAVIORS = ["idle", "notice", "approach", "interact", "wander", "explore", "play", "rest", "sleep", "wake", "flee"] as const;
export type Behavior = (typeof BEHAVIORS)[number];

/** What a creature is seen doing. Finer than its behavior: it picks the animation and the words in the panel. */
export const ACTIVITIES = [
  "looking-around", "noticing", "heading-over", "strolling", "exploring", "studying", "sniffing", "glowing", "splashing",
  "dancing", "bouncing", "tumbling", "greeting", "resting", "sheltering", "hiding", "sleeping", "waking", "fleeing",
] as const;
export type Activity = (typeof ACTIVITIES)[number];

/** Sorts of places a creature can visit. See habitat.ts for where they are. */
export const SPOT_KINDS = ["flower", "plant", "mushroom", "glow", "water", "tree", "stone", "curiosity", "open"] as const;
export type SpotKind = (typeof SPOT_KINDS)[number];

/** Each from 0 to 1. */
export interface Personality {
  curiosity: number;
  playfulness: number;
  shyness: number;
  sociability: number;
  /** How restless it is: shorter pauses, fewer rests. */
  liveliness: number;
}

type Tastes = Partial<Record<SpotKind, number>>;
type Seconds = readonly [min: number, max: number];

export interface CreatureSpecies {
  label: string;
  /** Units per second when unhurried. */
  speed: number;
  gait: "walk" | "hop" | "float";
  /** Typical character. Each creature differs a little. */
  personality: Personality;
  /** How awake it feels, from 0 to 1. It looks for a place to sleep below 0.35 and wakes above 0.5. */
  awake(environment: Environment): number;
  /** What may follow when a behavior ends, and how readily. Needs such as sleep and shelter come first. */
  next: Partial<Record<Behavior, Partial<Record<Behavior, number>>>>;
  /** Places it likes to visit, to play, and to sleep. */
  visits: Tastes;
  plays: Tastes;
  sleeps: Tastes;
  /** What it does when it reaches something. A kind of place may have its own. */
  interacts: Partial<Record<SpotKind, Activity>> & { otherwise: Activity };
  playing: Activity;
  /** How it greets a good friend. */
  welcome: Activity;
  /** How long it looks at something, plays and rests. */
  lasts: { interact: Seconds; play: Seconds; rest: Seconds };
  /** How far it cares to go for something nice. */
  range: number;
  /** Rain does not send it looking for shelter. */
  enjoysRain?: boolean;
}

const day = ({ night }: Environment) => 1 - night;

/** All character lives in this table. Behavior code never asks which species it is dealing with. */
export const CREATURE_SPECIES: Record<CreatureSpeciesId, CreatureSpecies> = {
  mossling: {
    label: "Mossling",
    speed: 0.34,
    gait: "walk",
    personality: { curiosity: 0.85, playfulness: 0.4, shyness: 0.25, sociability: 0.55, liveliness: 0.6 },
    awake: (environment) => day(environment) * (1 - 0.2 * environment.rain),
    next: {
      idle: { notice: 5, explore: 2, wander: 1.5, rest: 0.5 },
      notice: { approach: 1 },
      interact: { idle: 2, notice: 3, explore: 1 },
      wander: { notice: 3, idle: 2 },
      explore: { notice: 4, idle: 2 },
      play: { idle: 2, rest: 1 },
      rest: { idle: 1 },
      wake: { idle: 1, wander: 1 },
      flee: { idle: 1 },
    },
    visits: { mushroom: 4, plant: 3, flower: 2, curiosity: 2, stone: 1.2, glow: 1.5 },
    plays: { flower: 1, open: 1 },
    sleeps: { tree: 3, stone: 1 },
    interacts: { otherwise: "studying" },
    playing: "tumbling",
    welcome: "tumbling",
    lasts: { interact: [6, 11], play: [5, 8], rest: [10, 18] },
    range: 5,
  },
  lumi: {
    label: "Lumi",
    speed: 0.27,
    gait: "float",
    personality: { curiosity: 0.45, playfulness: 0.4, shyness: 0.9, sociability: 0.5, liveliness: 0.45 },
    awake: ({ night, sunlight }) => clamp(night + 0.2 * (1 - sunlight)),
    next: {
      idle: { approach: 4, wander: 2 },
      interact: { play: 2, rest: 1.5, wander: 2, approach: 1 },
      wander: { approach: 4, idle: 1 },
      play: { rest: 1, wander: 2 },
      rest: { wander: 2, approach: 2 },
      wake: { wander: 1 },
      flee: { rest: 1 },
    },
    visits: { glow: 7, mushroom: 2, curiosity: 1.5, water: 0.6 },
    plays: { glow: 1 },
    sleeps: { glow: 3, tree: 2 },
    interacts: { otherwise: "glowing" },
    playing: "dancing",
    welcome: "dancing",
    lasts: { interact: [9, 16], play: [8, 13], rest: [9, 16] },
    range: 3.5,
  },
  puffkin: {
    label: "Puffkin",
    speed: 0.52,
    gait: "hop",
    personality: { curiosity: 0.5, playfulness: 0.9, shyness: 0.1, sociability: 0.9, liveliness: 0.85 },
    awake: (environment) => day(environment) * (1 - 0.2 * environment.rain),
    next: {
      idle: { play: 4, wander: 3, approach: 2.5 },
      interact: { play: 3, wander: 2, idle: 1 },
      wander: { play: 4, idle: 1, approach: 1 },
      play: { rest: 2.5, wander: 2, idle: 1 },
      rest: { idle: 1, wander: 1 },
      wake: { play: 1, wander: 1 },
      flee: { idle: 1 },
    },
    visits: { flower: 4, plant: 2, open: 1, curiosity: 0.5 },
    plays: { flower: 2, open: 3 },
    sleeps: { flower: 2, tree: 2 },
    interacts: { otherwise: "sniffing" },
    playing: "bouncing",
    welcome: "bouncing",
    lasts: { interact: [4, 7], play: [7, 12], rest: [6, 11] },
    range: 3.5,
  },
  dewdrop: {
    label: "Dewdrop",
    speed: 0.17,
    gait: "walk",
    personality: { curiosity: 0.3, playfulness: 0.4, shyness: 0.3, sociability: 0.75, liveliness: 0.15 },
    // Sleepy at the best of times, and more so in the cold. Rain cheers it up.
    awake: ({ night, rain, warmth }) => clamp((1 - night) * 0.8 + rain * 0.25 - (warmth < 0.3 ? 0.18 : 0)),
    next: {
      idle: { approach: 4, rest: 2, play: 1 },
      interact: { rest: 3, play: 1.5, idle: 1 },
      wander: { approach: 3, rest: 1 },
      play: { rest: 3, idle: 1 },
      rest: { idle: 2, approach: 2, play: 0.7 },
      wake: { rest: 1, idle: 1 },
      flee: { rest: 1 },
    },
    visits: { water: 8, flower: 0.3 },
    plays: { water: 1 },
    sleeps: { water: 1 },
    interacts: { water: "splashing", otherwise: "studying" },
    playing: "splashing",
    welcome: "greeting",
    lasts: { interact: [7, 12], play: [6, 10], rest: [14, 26] },
    range: 3,
    enjoysRain: true,
  },
  nimbling: {
    label: "Nimbling",
    speed: 0.3,
    gait: "hop",
    personality: { curiosity: 0.4, playfulness: 0.65, shyness: 0.35, sociability: 0.8, liveliness: 0.4 },
    // Bright light makes it drowsy. Clouds, dusk and moonlight suit it.
    awake: ({ sunlight }) => clamp(1.15 - 0.95 * sunlight),
    next: {
      idle: { approach: 3, wander: 2, play: 2 },
      interact: { wander: 2, play: 2, rest: 1, approach: 1 },
      wander: { approach: 3, play: 1, idle: 1 },
      play: { rest: 1.5, wander: 2, idle: 1 },
      rest: { idle: 1, approach: 1 },
      wake: { idle: 1, wander: 1 },
      flee: { idle: 1 },
    },
    visits: { plant: 4, glow: 3, tree: 1, stone: 0.5, flower: 0.5 },
    plays: { open: 2, glow: 1 },
    sleeps: { tree: 3, open: 1 },
    interacts: { glow: "glowing", otherwise: "sniffing" },
    playing: "bouncing",
    welcome: "bouncing",
    lasts: { interact: [7, 12], play: [7, 12], rest: [9, 16] },
    range: 2.2,
  },
};
