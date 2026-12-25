import type { Creature } from "@/game/creatures/creature";
import type { Personality } from "@/game/creatures/species";
import type { ItemId } from "@/game/items/items";
import { readClock } from "@/game/time/clock";
import { clamp } from "@/lib/noise";

/** One kind of thing the player has given, however often. */
export interface Gift {
  item: ItemId;
  count: number;
  firstAt: number;
  lastAt: number;
}

/**
 * What one creature remembers of the player, and how fond it has grown. Part of the save. It only
 * ever grows: nothing here looks at how long the player was away.
 */
export interface Bond {
  creature: string;
  /** From 0 to 100. */
  warmth: number;
  metAt: number;
  /** Different days on which the player came by. */
  visits: number;
  lastVisitAt: number;
  /** One entry per kind of gift, in the order they were first given. */
  gifts: readonly Gift[];
}

export const MAX_WARMTH = 100;
/** Warmth before a creature's own pace is taken into account. */
export const WARMTH = { visit: 5, favourite: 10, liked: 6, kind: 3 } as const;

/** How close a creature feels. The place in the list is the number of hearts. */
export const CLOSENESS = [
  { id: "new", label: "Just met", from: 0 },
  { id: "familiar", label: "Familiar face", from: 12 },
  { id: "friend", label: "Friend", from: 30 },
  { id: "good-friend", label: "Good friend", from: 60 },
  { id: "dear-friend", label: "Dear friend", from: 95 },
] as const;
export const HEARTS = CLOSENESS.length - 1;
export const FRIEND = 2;
export const GOOD_FRIEND = 3;
export const DEAR_FRIEND = 4;

export const heartsOf = ({ warmth }: Pick<Bond, "warmth">) => CLOSENESS.findLastIndex(({ from }) => warmth >= from);
export const bondWith = (bonds: readonly Bond[], creature: string) => bonds.find((bond) => bond.creature === creature);

/** Everyone warms up at their own pace: sociable ones quickly, shy ones slowly. */
export const paceOf = ({ sociability, curiosity, shyness }: Personality) => clamp(0.7 + 0.6 * sociability + 0.3 * curiosity - 0.6 * shyness, 0.5, 1.5);

const dayOf = (tick: number) => readClock(tick).day;
const warmed = (warmth: number, by: number, { personality }: Creature) => Math.min(Math.round((warmth + by * paceOf(personality)) * 10) / 10, MAX_WARMTH);
const replace = (bonds: readonly Bond[], changed: Bond) => bonds.map((bond) => (bond.creature === changed.creature ? changed : bond));

/** The player turned to a creature. The first time on a day counts, and someone asleep does not notice. */
export function visit(bonds: readonly Bond[], creature: Creature, tick: number): readonly Bond[] {
  if (creature.behavior === "sleep") return bonds;
  const bond = bondWith(bonds, creature.id);
  if (!bond) return [...bonds, { creature: creature.id, warmth: warmed(0, WARMTH.visit, creature), metAt: tick, visits: 1, lastVisitAt: tick, gifts: [] }];
  if (dayOf(bond.lastVisitAt) === dayOf(tick)) return bonds;
  return replace(bonds, { ...bond, warmth: warmed(bond.warmth, WARMTH.visit, creature), visits: bond.visits + 1, lastVisitAt: tick });
}

/** Whether it has had a present today. One is plenty to be happy with. */
export const hasGiftFrom = (bond: Bond | undefined, tick: number) => bond?.gifts.some(({ lastAt }) => dayOf(lastAt) === dayOf(tick)) ?? false;

export function rememberGift(bonds: readonly Bond[], creature: Creature, item: ItemId, warmth: number, tick: number): readonly Bond[] {
  const known = bondWith(bonds, creature.id) ? bonds : [...bonds, { creature: creature.id, warmth: 0, metAt: tick, visits: 1, lastVisitAt: tick, gifts: [] }];
  const bond = bondWith(known, creature.id)!;
  const before = bond.gifts.find((gift) => gift.item === item);
  const gifts = before ? bond.gifts.map((gift) => (gift === before ? { ...gift, count: gift.count + 1, lastAt: tick } : gift)) : [...bond.gifts, { item, count: 1, firstAt: tick, lastAt: tick }];
  return replace(known, { ...bond, warmth: warmed(bond.warmth, warmth, creature), gifts });
}
