import type { MilestoneId } from "@/game/discovery/milestones";
import type { ItemCount, ItemId } from "@/game/items/items";

export const RECIPE_CATEGORIES = {
  garden: "Garden decorations",
  planters: "Planters",
  furniture: "Small furniture",
  magical: "Magical decorations",
  environment: "Environmental objects",
} as const;
export type RecipeCategory = keyof typeof RECIPE_CATEGORIES;

export interface Recipe {
  /** Permanent. */
  id: string;
  name: string;
  description: string;
  category: RecipeCategory;
  ingredients: readonly ItemCount[];
  output: { item: ItemId; count: number };
  /** Known only after finding the secret of one of these objects, or reaching a milestone of the journal. */
  unlock?: ({ discoveries: readonly string[] } | { milestone: MilestoneId }) & { hint: string };
}

/** Every recipe. See "Adding items and recipes" in ARCHITECTURE.md. */
export const RECIPES: readonly Recipe[] = [
  {
    id: "wooden-planter", name: "Wooden planter", category: "planters", description: "Four boards, a little gravel, and daisies on top.",
    ingredients: [{ item: "branch", count: 3 }, { item: "stone", count: 1 }, { item: "daisy", count: 2 }, { item: "wildflower-seed", count: 1 }], output: { item: "wooden-planter", count: 1 },
  },
  {
    id: "flower-pot", name: "Tulip pot", category: "planters", description: "A round pot that keeps its flowers upright in any wind.",
    ingredients: [{ item: "stone", count: 2 }, { item: "tulip", count: 2 }], output: { item: "flower-pot", count: 1 },
  },
  {
    id: "wildflower-basket", name: "Wildflower basket", category: "garden", description: "One of nearly everything that flowers on the island.",
    ingredients: [{ item: "reed", count: 2 }, { item: "daisy", count: 1 }, { item: "tulip", count: 1 }, { item: "lavender", count: 1 }, { item: "bluebell", count: 1 }], output: { item: "wildflower-basket", count: 1 },
  },
  {
    id: "stone-birdbath", name: "Stone birdbath", category: "garden", description: "The first rain will fill it.",
    ingredients: [{ item: "stone", count: 4 }, { item: "moss", count: 2 }], output: { item: "stone-birdbath", count: 1 },
  },
  {
    id: "seed-feeder", name: "Seed feeder", category: "garden", description: "For whoever comes by hungry.",
    ingredients: [{ item: "branch", count: 2 }, { item: "sunflower-seed", count: 2 }, { item: "pine-cone", count: 1 }], output: { item: "seed-feeder", count: 1 },
  },
  {
    id: "garden-bench", name: "Garden bench", category: "furniture", description: "Best placed where there is something to look at.",
    ingredients: [{ item: "branch", count: 5 }, { item: "stone", count: 2 }], output: { item: "garden-bench", count: 1 },
  },
  {
    id: "toadstool-seat", name: "Toadstool seat", category: "furniture", description: "Moss under the cap makes it surprisingly soft.",
    ingredients: [{ item: "toadstool", count: 2 }, { item: "branch", count: 1 }, { item: "moss", count: 1 }], output: { item: "toadstool-seat", count: 1 },
  },
  {
    id: "pebble-path", name: "Pebble path", category: "environment", description: "Makes two pieces, to lay one after the other.",
    ingredients: [{ item: "stone", count: 3 }], output: { item: "pebble-path", count: 2 },
  },
  {
    id: "mossy-log", name: "Mossy log", category: "environment", description: "It looks as if it had always been there.",
    ingredients: [{ item: "branch", count: 3 }, { item: "moss", count: 2 }, { item: "toadstool", count: 1 }], output: { item: "mossy-log", count: 1 },
  },
  {
    id: "mushroom-lantern", name: "Mushroom lantern", category: "magical", description: "It needs no candle. The glowcap does the work.",
    ingredients: [{ item: "branch", count: 2 }, { item: "glowcap", count: 1 }], output: { item: "mushroom-lantern", count: 1 },
  },
  {
    id: "ring-stone", name: "Ring stone", category: "magical", description: "A small copy of something you once found.",
    ingredients: [{ item: "stone", count: 3 }, { item: "glowcap", count: 3 }], output: { item: "ring-stone", count: 1 },
    unlock: { discoveries: ["glowcap-ring-1"], hint: "Discover the mushrooms that grow in a circle." },
  },
  {
    id: "moon-orb", name: "Moon orb", category: "magical", description: "Dew for the light, blossom to hold it.",
    ingredients: [{ item: "stone", count: 2 }, { item: "moon-blossom", count: 2 }, { item: "moonbell-dew", count: 1 }], output: { item: "moon-orb", count: 1 },
    unlock: { discoveries: ["blossom-tree-1"], hint: "Discover what the old blossom tree is hiding." },
  },
  {
    id: "moonstone-lamp", name: "Moonstone lamp", category: "magical", description: "A little of Moonrest, to put wherever you like.",
    ingredients: [{ item: "stone", count: 2 }, { item: "moonstone", count: 2 }, { item: "star-petal", count: 2 }], output: { item: "moonstone-lamp", count: 1 },
    unlock: { discoveries: ["waystone-1"], hint: "Discover what the old stone by the shore points at." },
  },
  {
    id: "reading-stand", name: "Reading stand", category: "furniture", description: "Somewhere to leave the journal open.",
    ingredients: [{ item: "branch", count: 3 }, { item: "stone", count: 1 }, { item: "lavender", count: 1 }], output: { item: "reading-stand", count: 1 },
    unlock: { milestone: "little-artisan", hint: "Make a few different things first. This one is a gift from your journal." },
  },
];

export const recipeById = (id: string): Recipe | undefined => RECIPES.find((recipe) => recipe.id === id);
