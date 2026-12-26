import type { KindId } from "@/game/interaction/kinds";
import type { ItemCount } from "@/game/items/items";
import type { GrowthStage } from "@/game/plants/species";
import { MINUTES_PER_DAY } from "@/game/time/clock";

/** What can be taken from one kind of object. Nothing is ever used up: it only takes a while to be ready again. */
export interface Resource {
  yields: readonly ItemCount[];
  /** Ticks until there is something to take again. */
  regrows: number;
  /** For living plants: the stages at which there is something to take. */
  stages?: readonly GrowthStage[];
  /** What happens, told when it is taken. */
  note: string;
  /** Shown while there is nothing to take yet. */
  waiting: string;
}

const HOUR = MINUTES_PER_DAY / 24;
/** No entry in a save may claim to take longer than this. */
export const LONGEST_REGROWTH = 2 * MINUTES_PER_DAY;

const FLOWERS_WAITING = "New buds are coming up between the rest.";
const TREE_WAITING = "Nothing new has fallen yet.";

/** Kinds that are not listed cannot be gathered from. Keep the matching action in interaction/kinds.ts. */
export const RESOURCES: Partial<Record<KindId, Resource>> = {
  daisy: { yields: [{ item: "daisy", count: 2 }, { item: "wildflower-seed", count: 1 }], regrows: 6 * HOUR, note: "You pick a few and leave the rest to spread.", waiting: FLOWERS_WAITING },
  tulip: { yields: [{ item: "tulip", count: 2 }], regrows: 6 * HOUR, note: "The stems snap cleanly.", waiting: FLOWERS_WAITING },
  lavender: { yields: [{ item: "lavender", count: 2 }], regrows: 6 * HOUR, note: "The scent stays on your hands.", waiting: FLOWERS_WAITING },
  bluebell: { yields: [{ item: "bluebell", count: 2 }], regrows: 6 * HOUR, note: "You choose the ones that lean furthest.", waiting: FLOWERS_WAITING },
  poppy: { yields: [{ item: "wildflower-seed", count: 2 }], regrows: 12 * HOUR, stages: ["flowering"], note: "You shake the seeds out and leave the flower standing.", waiting: "The seed heads are filling again." },
  foxglove: { yields: [{ item: "wildflower-seed", count: 2 }], regrows: 12 * HOUR, stages: ["flowering"], note: "Seeds as fine as dust. The bells stay where they are.", waiting: "The seed heads are filling again." },
  sunflower: { yields: [{ item: "sunflower-seed", count: 3 }], regrows: 12 * HOUR, stages: ["flowering"], note: "A handful comes loose, and there are plenty left.", waiting: "The next seeds are still ripening." },

  toadstool: { yields: [{ item: "toadstool", count: 2 }], regrows: 8 * HOUR, note: "You twist them free, and the ground closes over.", waiting: "Small red buttons are pushing up through the moss." },
  glowcap: { yields: [{ item: "glowcap", count: 1 }], regrows: 8 * HOUR, note: "Its light flickers once, then steadies.", waiting: "A new cap is forming where the last one stood." },
  "glowcap-ring": { yields: [{ item: "glowcap", count: 3 }], regrows: 12 * HOUR, note: "You take every third one, so the ring stays whole.", waiting: "The gaps in the ring are closing." },

  rock: { yields: [{ item: "stone", count: 2 }, { item: "moss", count: 1 }], regrows: 4 * HOUR, note: "Loose stones lie around its foot, and a cushion of moss lifts off.", waiting: "The moss has not grown back yet." },
  reeds: { yields: [{ item: "reed", count: 2 }], regrows: 6 * HOUR, note: "You cut two, close to the water.", waiting: "The cut stems are growing back." },
  "round-tree": { yields: [{ item: "branch", count: 2 }], regrows: 4 * HOUR, note: "There are always a few fallen branches underneath.", waiting: TREE_WAITING },
  birch: { yields: [{ item: "branch", count: 2 }], regrows: 4 * HOUR, note: "Two pale branches have come down in the wind.", waiting: TREE_WAITING },
  conifer: { yields: [{ item: "branch", count: 1 }, { item: "pine-cone", count: 2 }], regrows: 4 * HOUR, note: "Under the lowest boughs lie a branch and some cones.", waiting: TREE_WAITING },

  "silver-willow": { yields: [{ item: "branch", count: 2 }], regrows: 4 * HOUR, note: "Two silvery branches lie in the grass below it.", waiting: TREE_WAITING },
  moonstones: { yields: [{ item: "moonstone", count: 1 }], regrows: 12 * HOUR, note: "One small crystal comes away in your hand, still cool.", waiting: "A new crystal is forming, very slowly." },
  starflower: { yields: [{ item: "star-petal", count: 2 }], regrows: 12 * HOUR, stages: ["flowering"], note: "Two petals come loose. The flower closes the gap.", waiting: "The petals are still growing back." },
  cloudberry: { yields: [{ item: "cloudberry", count: 2 }], regrows: 8 * HOUR, stages: ["flowering"], note: "They weigh almost nothing. You leave some for the Nimblings.", waiting: "The next berries are still green." },

  "blossom-tree": { yields: [{ item: "moon-blossom", count: 2 }], regrows: 12 * HOUR, note: "Two petals drift down into your open hand.", waiting: "The petals are holding on for now." },
  sprout: { yields: [{ item: "moonbell-dew", count: 1 }], regrows: 12 * HOUR, stages: ["mature", "flowering"], note: "One bright drop rolls off the leaf.", waiting: "The leaves are dry. New dew takes its time." },
  moonbell: { yields: [{ item: "moonbell-dew", count: 1 }], regrows: 12 * HOUR, stages: ["mature", "flowering"], note: "One bright drop rolls off the leaf.", waiting: "The leaves are dry. New dew takes its time." },
};
