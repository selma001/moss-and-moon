import { receiveGift } from "@/game/creatures/behavior";
import type { Creature } from "@/game/creatures/creature";
import type { CreatureSpeciesId } from "@/game/creatures/species";
import { type Inventory, removeItems } from "@/game/items/inventory";
import { type ItemId, itemOf } from "@/game/items/items";
import { createRng } from "@/lib/random";
import { type Bond, bondWith, hasGiftFrom, rememberGift, WARMTH } from "./bonds";

export type Reaction = "favourite" | "liked" | "kind";

/** What a family is fond of. Each creature loves one of these above all. */
const LIKES: Record<CreatureSpeciesId, readonly [ItemId, ...ItemId[]]> = {
  mossling: ["toadstool", "moss", "pine-cone", "branch", "bluebell"],
  lumi: ["glowcap", "lavender", "bluebell", "moon-blossom", "moonbell-dew"],
  puffkin: ["daisy", "tulip", "wildflower-seed", "sunflower-seed", "lavender"],
  dewdrop: ["stone", "reed", "moss", "tulip", "moonbell-dew"],
  nimbling: ["cloudberry", "star-petal", "daisy", "moss", "wildflower-seed"],
};

const THANKS: Record<CreatureSpeciesId, Record<Reaction, string>> = {
  mossling: {
    favourite: "It turns the gift over and over, then tumbles across the grass for joy. This is its favourite thing in the world.",
    liked: "It studies the gift from every side, and tucks it into its moss.",
    kind: "It tilts its head at the gift, sniffs it, and decides to keep it.",
  },
  lumi: {
    favourite: "Its light flares up all at once, and it begins to dance. You found its favourite.",
    liked: "It drifts closer than it ever would for nothing, and its light turns warmer.",
    kind: "It waits a moment, then comes to see what you have put down.",
  },
  puffkin: {
    favourite: "It bounces so high that its ears lag behind. Nothing could have pleased it more.",
    liked: "It takes the gift in both paws and wiggles its nose at you.",
    kind: "It is not sure what this is for, but it is delighted that you thought of it.",
  },
  dewdrop: {
    favourite: "Its eyes open wide, for once. It holds the gift close and leans against it. This is its favourite.",
    liked: "It gives a slow, happy blink and puts the gift down in the shallow water beside it.",
    kind: "It blinks at the gift, then at you, and smiles.",
  },
  nimbling: {
    favourite: "It leaps straight up, and takes a while to come back down. This is what it loves most.",
    liked: "It nudges the gift with its nose, and leans against your hand for a moment.",
    kind: "It walks around the gift once, and then sits down on it to keep it safe.",
  },
};

export const isGift = (item: ItemId) => itemOf(item).category !== "crafted";

/** The one thing this creature loves most. The same for as long as it lives. */
export const favouriteGiftOf = ({ id, name, species }: Creature): ItemId => createRng(0, `favourite-gift-${id}-${name}`).pick(LIKES[species]);

export const reactionTo = (creature: Creature, item: ItemId): Reaction => (item === favouriteGiftOf(creature) ? "favourite" : LIKES[creature.species].includes(item) ? "liked" : "kind");

export const thanksFor = ({ species }: Creature, reaction: Reaction) => THANKS[species][reaction];

/** What the player could give this creature right now. Nothing while it sleeps, slips away, or is still happy with today's gift. */
export function giftsFor(creature: Creature, bonds: readonly Bond[], inventory: Inventory, tick: number): ItemId[] {
  if (creature.behavior === "sleep" || creature.behavior === "flee" || hasGiftFrom(bondWith(bonds, creature.id), tick)) return [];
  return [...new Set(inventory.map(({ item }) => item))].filter(isGift);
}

interface Giving {
  tick: number;
  creatures: readonly Creature[];
  bonds: readonly Bond[];
  inventory: Inventory;
}

export type GivingResult =
  | { ok: true; reaction: Reaction; creatures: readonly Creature[]; bonds: readonly Bond[]; inventory: Inventory }
  | { ok: false; reason: "nobody" | "not-now" };

/** Hands one item to a creature: it leaves the satchel, is remembered, and the creature shows what it thinks of it. */
export function giveGift({ tick, creatures, bonds, inventory }: Giving, creatureId: string, item: ItemId): GivingResult {
  const creature = creatures.find(({ id }) => id === creatureId);
  if (!creature) return { ok: false, reason: "nobody" };
  if (!giftsFor(creature, bonds, inventory, tick).includes(item)) return { ok: false, reason: "not-now" };
  const taken = removeItems(inventory, [{ item, count: 1 }]);
  if (!taken.ok) return { ok: false, reason: "not-now" };
  const reaction = reactionTo(creature, item);
  return {
    ok: true,
    reaction,
    inventory: taken.inventory,
    bonds: rememberGift(bonds, creature, item, WARMTH[reaction], tick),
    creatures: creatures.map((other) => (other === creature ? receiveGift(creature, reaction === "favourite", tick) : other)),
  };
}
