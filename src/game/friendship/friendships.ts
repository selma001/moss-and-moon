import type { Creature } from "@/game/creatures/creature";
import { clamp } from "@/lib/noise";
import { createRng } from "@/lib/random";

/** Two creatures who know each other. Part of the save. Like the bonds with the player, it only grows. */
export interface Friendship {
  /** Their ids, in alphabetical order. */
  between: readonly [string, string];
  /** From 0 to 100. */
  warmth: number;
  /** When they first stopped for each other, and when they last did. */
  since: number;
  lastAt: number;
}

const GREETING = 2;
const GAME = 3;
const MAX = 100;
const FRIENDS = 18;
const INSEPARABLE = 60;

const pairOf = (a: string, b: string): readonly [string, string] => (a < b ? [a, b] : [b, a]);
const between = (friendships: readonly Friendship[], a: string, b: string) => {
  const [first, second] = pairOf(a, b);
  return friendships.find((friendship) => friendship.between[0] === first && friendship.between[1] === second);
};

/** How well two creatures suit each other. Some pairs click at once, and some never get beyond a greeting. */
const affinityOf = (a: Creature, b: Creature) => {
  const [first, second] = pairOf(`${a.id} ${a.name}`, `${b.id} ${b.name}`);
  return 0.15 + 1.5 * createRng(0, `affinity-${first}-${second}`).next() ** 1.6;
};

/** How fond two creatures are of each other, from 0 to 1. */
export const fondnessBetween = (friendships: readonly Friendship[], a: string, b: string) => clamp((between(friendships, a, b)?.warmth ?? 0) / INSEPARABLE);

/** Pairs that stopped for each other at this very tick: both plans began now, and each is about the other. */
function meetingsAt(creatures: readonly Creature[], tick: number): [Creature, Creature][] {
  const starting = creatures.filter(({ updatedAt, focus }) => updatedAt === tick && focus !== null);
  return starting.flatMap((a): [Creature, Creature][] => {
    const b = starting.find(({ id, focus }) => id === a.focus && focus === a.id);
    return b && a.id < b.id ? [[a, b]] : [];
  });
}

/** Writes down who met whom. Call it after the creatures have moved. Returns the same list when nobody did. */
export function stepFriendships(friendships: readonly Friendship[], creatures: readonly Creature[], tick: number): readonly Friendship[] {
  let next = friendships;
  for (const [a, b] of meetingsAt(creatures, tick)) {
    const known = between(next, a.id, b.id);
    const gained = Math.round((a.behavior === "play" ? GAME : GREETING) * affinityOf(a, b) * 10) / 10;
    if (!known) next = [...next, { between: pairOf(a.id, b.id), warmth: gained, since: tick, lastAt: tick }];
    else next = next.map((friendship) => (friendship === known ? { ...known, warmth: Math.min(Math.round((known.warmth + gained) * 10) / 10, MAX), lastAt: tick } : friendship));
  }
  return next;
}

export interface Companion {
  id: string;
  isInseparable: boolean;
}

/** Who a creature has made friends with, dearest first and five at most. Those it has only greeted a few times are left out. */
export const companionsOf = (friendships: readonly Friendship[], creature: string): Companion[] =>
  friendships
    .filter((friendship) => friendship.between.includes(creature) && friendship.warmth >= FRIENDS)
    .toSorted((a, b) => b.warmth - a.warmth)
    .slice(0, 5)
    .map(({ between: [first, second], warmth }) => ({ id: first === creature ? second : first, isInseparable: warmth >= INSEPARABLE }));
