export const ITEM_CATEGORIES = {
  seeds: "Seeds",
  flowers: "Flowers",
  mushrooms: "Mushrooms",
  materials: "Natural materials",
  discoveries: "Special discoveries",
  crafted: "Crafted objects",
} as const;
export type ItemCategory = keyof typeof ITEM_CATEGORIES;

export const RARITIES = { common: "Common", uncommon: "Uncommon", rare: "Rare" } as const;
export type Rarity = keyof typeof RARITIES;

/** What every copy of an item has in common. How it is drawn is found by its id in components/ui/item-art.tsx. */
export interface ItemDefinition {
  name: string;
  category: ItemCategory;
  description: string;
  /** How many fit in one pocket. */
  maxStack: number;
  /** Common when left out. */
  rarity?: Rarity;
}

/**
 * Every item there is. The key is its permanent id: saves refer to it, so never rename one.
 * See "Adding items and recipes" in ARCHITECTURE.md.
 */
export const ITEMS = {
  "wildflower-seed": { name: "Wildflower seeds", category: "seeds", maxStack: 20, description: "A pinch of mixed seeds, shaken loose from the flower heads." },
  "pine-cone": { name: "Fir cone", category: "seeds", maxStack: 20, description: "Dropped by the firs. Its scales open in dry weather." },
  "sunflower-seed": { name: "Sunflower seeds", category: "seeds", maxStack: 20, rarity: "uncommon", description: "Striped seeds from the middle of an open sunflower." },

  daisy: { name: "Daisy", category: "flowers", maxStack: 20, description: "White petals around a yellow button." },
  tulip: { name: "Rose tulip", category: "flowers", maxStack: 20, description: "A pink cup on a straight green stem." },
  lavender: { name: "Lavender sprig", category: "flowers", maxStack: 20, description: "Still smells of the warm slope it grew on." },
  bluebell: { name: "Bluebell", category: "flowers", maxStack: 20, description: "A bowed stem with a row of blue bells." },

  toadstool: { name: "Red toadstool", category: "mushrooms", maxStack: 20, description: "A spotted cap. Lovely to look at, and not for eating." },
  glowcap: { name: "Glowcap", category: "mushrooms", maxStack: 20, rarity: "uncommon", description: "It goes on glowing long after it is picked." },

  branch: { name: "Fallen branch", category: "materials", maxStack: 20, description: "Dry, sound wood from below the trees." },
  stone: { name: "Smooth stone", category: "materials", maxStack: 20, description: "Worn round, and just the size of a palm." },
  moss: { name: "Cushion moss", category: "materials", maxStack: 20, description: "Springy and green, lifted from a rock in one piece." },
  reed: { name: "Reed", category: "materials", maxStack: 20, description: "Long and bendy. Good for weaving." },

  "moon-blossom": { name: "Moon blossom", category: "discoveries", maxStack: 10, rarity: "rare", description: "A petal from the old blossom tree. It never wilts." },
  "moonbell-dew": { name: "Moonbell dew", category: "discoveries", maxStack: 10, rarity: "rare", description: "A drop that shines by itself, gathered from a moonbell." },
  "star-petal": { name: "Star petal", category: "discoveries", maxStack: 20, rarity: "uncommon", description: "A pale petal from Moonrest. It is a little warm." },
  cloudberry: { name: "Cloudberry", category: "discoveries", maxStack: 20, rarity: "uncommon", description: "Round, gold and as light as a puff of cloud." },
  moonstone: { name: "Moonstone", category: "discoveries", maxStack: 10, rarity: "rare", description: "A milky crystal that keeps some of the moonlight for itself." },

  "wooden-planter": { name: "Wooden planter", category: "crafted", maxStack: 5, description: "A low wooden trough with daisies growing in it." },
  "flower-pot": { name: "Tulip pot", category: "crafted", maxStack: 5, description: "A round stone pot with three tulips." },
  "wildflower-basket": { name: "Wildflower basket", category: "crafted", maxStack: 5, description: "A woven basket, filled to the brim with flowers." },
  "stone-birdbath": { name: "Stone birdbath", category: "crafted", maxStack: 5, description: "A shallow basin on a mossy foot." },
  "seed-feeder": { name: "Seed feeder", category: "crafted", maxStack: 5, description: "A little roof on a post, with a tray of seeds below." },
  "garden-bench": { name: "Garden bench", category: "crafted", maxStack: 5, description: "A plain bench of split branches, for sitting and looking." },
  "toadstool-seat": { name: "Toadstool seat", category: "crafted", maxStack: 5, description: "A stool with a spotted red cushion. Sturdier than it looks." },
  "pebble-path": { name: "Pebble path", category: "crafted", maxStack: 20, description: "A few flat stones, set into the grass. Creatures can walk over them." },
  "mossy-log": { name: "Mossy log", category: "crafted", maxStack: 5, description: "An old log with moss on its back and toadstools along its side." },
  "mushroom-lantern": { name: "Mushroom lantern", category: "crafted", maxStack: 5, rarity: "uncommon", description: "A glowcap hung from a crooked branch. It lights up after dark." },
  "ring-stone": { name: "Ring stone", category: "crafted", maxStack: 5, rarity: "rare", description: "A standing stone with a glowing ring, like the one behind the hill." },
  "moon-orb": { name: "Moon orb", category: "crafted", maxStack: 5, rarity: "rare", description: "A pale globe on a stone stand. It fills with light at night." },
  "reading-stand": { name: "Reading stand", category: "crafted", maxStack: 5, rarity: "uncommon", description: "A slanted stand with an open book on it, and a sprig of lavender to keep the page." },
  "moonstone-lamp": { name: "Moonstone lamp", category: "crafted", maxStack: 5, rarity: "rare", description: "Three crystals in a ring of star petals. It shines like Moonrest after dark." },
} as const satisfies Record<string, ItemDefinition>;

export type ItemId = keyof typeof ITEMS;
export const ITEM_IDS = Object.keys(ITEMS) as [ItemId, ...ItemId[]];

export const isItemId = (id: string): id is ItemId => Object.hasOwn(ITEMS, id);
export const itemOf = (id: ItemId): ItemDefinition => ITEMS[id];

/** Some number of one item. */
export interface ItemCount {
  item: ItemId;
  count: number;
}
