import type { Decoration } from "@/game/placement/decorations";
import { definitionOf, type DiscoveryCategory } from "./definitions";
import type { Discovery } from "./discoveries";

export const COVERS = { moss: "Moss green", meadow: "Pressed meadow", moonlit: "Moonlit lavender", rosy: "Rose garden", starlit: "Starlit blue" } as const;
export type CoverId = keyof typeof COVERS;
export const COVER_IDS = Object.keys(COVERS) as [CoverId, ...CoverId[]];

/** Something nice to have. Nothing in the game depends on it. */
export type Reward =
  /** A drawing for the first pages of the journal. */
  | { type: "illustration"; id: "island-map" | "neighbours" | "pressed-flowers"; label: string }
  | { type: "cover"; id: CoverId; label: string }
  /** Teaches a recipe. The recipe names the milestone in its `unlock`. */
  | { type: "recipe"; id: string; label: string }
  /** Fireflies around the player's decorations after dark. */
  | { type: "effect"; id: "fireflies"; label: string };

/** What milestones are measured against. */
export interface Progressing {
  discoveries: readonly Discovery[];
  decorations: readonly Decoration[];
}

interface MilestoneDefinition {
  /** Also a title the player can wear once it is reached. */
  title: string;
  /** What it is about, as an invitation and not an order. */
  description: string;
  /** Said when it is reached. */
  reached: string;
  goal: number;
  count(progressing: Progressing): number;
  rewards: readonly Reward[];
}

const entries = (...categories: DiscoveryCategory[]) => ({ discoveries }: Progressing) =>
  discoveries.filter(({ id }) => {
    const definition = definitionOf(id);
    return definition?.form === "entry" && categories.includes(definition.category);
  }).length;
const family = (name: string) => ({ discoveries }: Progressing) => discoveries.filter(({ id }) => id.startsWith(`${name}:`)).length;

/** What can only be met on Moonrest. */
const ON_MOONREST: ReadonlySet<string> = new Set(["species:nimbling", "plant:starflower", "plant:cloudberry", "nature:silver-willow", "nature:moonstones"]);

/** Every milestone. The key is its permanent id: saves refer to it. See "Adding milestones" in ARCHITECTURE.md. */
export const MILESTONES = {
  "first-steps": {
    title: "First Steps", description: "Wander about, and look at whatever catches your eye.", reached: "You are starting to know your way around.",
    goal: 10, count: entries("plants", "nature"), rewards: [{ type: "illustration", id: "island-map", label: "A map of the island" }],
  },
  "little-botanist": {
    title: "Little Botanist", description: "Get to know the plants that grow and change here.", reached: "You can tell them apart by their leaves now.",
    goal: 4, count: family("plant"), rewards: [{ type: "illustration", id: "pressed-flowers", label: "A page of pressed flowers" }, { type: "cover", id: "meadow", label: "The pressed meadow cover" }],
  },
  "creature-friend": {
    title: "Creature Friend", description: "Get to know four of the families who live here.", reached: "Wherever you go, somebody knows your face.",
    goal: 4, count: family("species"), rewards: [{ type: "illustration", id: "neighbours", label: "A portrait of the neighbours" }],
  },
  "curious-explorer": {
    title: "Curious Explorer", description: "Look twice, and look again after dark.", reached: "The island has begun to trust you with its secrets.",
    goal: 3, count: entries("secrets"), rewards: [{ type: "cover", id: "moonlit", label: "The moonlit lavender cover" }],
  },
  "little-artisan": {
    title: "Little Artisan", description: "Make a few different things with your own hands.", reached: "Your hands know what they are doing.",
    goal: 4, count: family("made"), rewards: [{ type: "recipe", id: "reading-stand", label: "The recipe for a reading stand" }],
  },
  "good-neighbour": {
    title: "Good Neighbour", description: "Come by now and then, and bring a little something.", reached: "You are part of the neighbourhood now.",
    goal: 5, count: family("befriended"), rewards: [{ type: "cover", id: "rosy", label: "The rose garden cover" }],
  },
  "garden-keeper": {
    title: "Garden Keeper", description: "Find places on the island for the things you make.", reached: "It is starting to look like somebody lives here.",
    goal: 5, count: ({ decorations }) => decorations.length, rewards: [{ type: "effect", id: "fireflies", label: "Fireflies around your decorations at night" }],
  },
  "moon-wanderer": {
    title: "Moon Wanderer", description: "See what there is beyond the shore.", reached: "Moonrest is a little less far away now.",
    goal: 4, count: ({ discoveries }) => discoveries.filter(({ id }) => ON_MOONREST.has(id)).length, rewards: [{ type: "cover", id: "starlit", label: "The starlit blue cover" }],
  },
} as const satisfies Record<string, MilestoneDefinition>;

export type MilestoneId = keyof typeof MILESTONES;
export const MILESTONE_IDS = Object.keys(MILESTONES) as [MilestoneId, ...MilestoneId[]];
export const milestoneOf = (id: MilestoneId): MilestoneDefinition => MILESTONES[id];

export interface CompletedMilestone {
  id: MilestoneId;
  tick: number;
}

/** What the journal keeps besides the discoveries themselves. Part of the save. */
export interface Journal {
  /** Oldest first. Once reached, a milestone stays reached, and with it its rewards. */
  milestones: readonly CompletedMilestone[];
  /** How many discoveries, from the oldest, the player has had a chance to read about. */
  read: number;
  /** The title the player chose to wear, and the cover they chose. */
  title: MilestoneId | null;
  cover: CoverId;
}
export const NEW_JOURNAL: Journal = { milestones: [], read: 0, title: null, cover: "moss" };

export const isReached = ({ milestones }: Pick<Journal, "milestones">, id: MilestoneId) => milestones.some((reached) => reached.id === id);

/** Everything unlocked so far. It follows from the milestones, so the two can never disagree. */
export const rewardsOf = ({ milestones }: Pick<Journal, "milestones">): Reward[] => milestones.flatMap(({ id }) => milestoneOf(id).rewards);
export const hasReward = (journal: Pick<Journal, "milestones">, id: Reward["id"]) => rewardsOf(journal).some((reward) => reward.id === id);
export const isCoverUnlocked = (journal: Pick<Journal, "milestones">, cover: CoverId) => cover === NEW_JOURNAL.cover || hasReward(journal, cover);

/** How far along a milestone is, never beyond its goal. */
export function progressOf(world: Progressing & { journal: Journal }, id: MilestoneId): { count: number; goal: number; isReached: boolean } {
  const { goal, count } = milestoneOf(id);
  const reached = isReached(world.journal, id);
  return { count: reached ? goal : Math.min(count(world), goal), goal, isReached: reached };
}
