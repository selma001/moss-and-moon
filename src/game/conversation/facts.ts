import { type Creature, energyAt } from "@/game/creatures/creature";
import type { CreatureSpeciesId, SpotKind } from "@/game/creatures/species";
import { type Season, seasonAt } from "@/game/environment/seasons";
import type { WeatherKind } from "@/game/environment/weather";
import { bondWith, FRIEND, heartsOf } from "@/game/friendship/bonds";
import { companionsOf } from "@/game/friendship/friendships";
import { favouriteGiftOf } from "@/game/friendship/gifts";
import { lastGiftOf } from "@/game/friendship/memories";
import type { ItemId } from "@/game/items/items";
import { type DayPhase, minuteOfDayAt, phaseAt, readClock } from "@/game/time/clock";
import type { WorldState } from "@/game/world/world";

/**
 * Everything a creature may draw on when it speaks. A copy of what is true at this moment, and the
 * only thing a conversation ever sees of the island. Nothing leads back from here to the world.
 */
export interface Facts {
  name: string;
  species: CreatureSpeciesId;
  /** How close it feels to the player, from 0 to 4. */
  hearts: number;
  mood: "lively" | "content" | "tired";
  phase: DayPhase;
  season: Season;
  weather: WeatherKind;
  day: number;
  metDaysAgo: number;
  /** Different days on which the player came by. */
  visits: number;
  lastGift: { item: ItemId; daysAgo: number } | null;
  /** Its favourite thing. Null while it does not know the player well enough to tell. */
  favouriteGift: ItemId | null;
  favouritePlace: SpotKind;
  /** Dearest first. */
  friends: readonly { name: string; isInseparable: boolean }[];
}

/** Whether a creature has time for a word: not when it sleeps, is off to bed, or would rather be alone. */
export const canTalk = ({ behavior, purpose }: Pick<Creature, "behavior" | "purpose">) => behavior !== "sleep" && behavior !== "flee" && purpose !== "sleep";

/** Undefined when nobody by that id lives here. */
export function factsOf(world: WorldState, creatureId: string): Facts | undefined {
  const creature = world.creatures.find(({ id }) => id === creatureId);
  if (!creature) return undefined;
  const { tick } = world;
  const { day } = readClock(tick);
  const daysSince = (then: number) => day - readClock(then).day;
  const bond = bondWith(world.bonds, creatureId);
  const hearts = bond ? heartsOf(bond) : 0;
  const lastGift = bond && lastGiftOf(bond);
  const favourite = favouriteGiftOf(creature);
  const energy = energyAt(creature, tick);
  return {
    name: creature.name,
    species: creature.species,
    hearts,
    mood: energy > 0.65 ? "lively" : energy > 0.3 ? "content" : "tired",
    phase: phaseAt(minuteOfDayAt(tick)),
    season: seasonAt(tick),
    weather: world.weather.kind,
    day,
    metDaysAgo: bond ? daysSince(bond.metAt) : 0,
    visits: bond?.visits ?? 1,
    lastGift: lastGift ? { item: lastGift.item, daysAgo: daysSince(lastGift.lastAt) } : null,
    favouriteGift: hearts >= FRIEND || bond?.gifts.some(({ item }) => item === favourite) ? favourite : null,
    favouritePlace: creature.favorite,
    friends: companionsOf(world.friendships, creatureId).flatMap(({ id, isInseparable }) => {
      const friend = world.creatures.find((other) => other.id === id);
      return friend ? [{ name: friend.name, isInseparable }] : [];
    }),
  };
}
