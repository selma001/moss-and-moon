import type { Creature } from "@/game/creatures/creature";
import { type Season, seasonAt } from "@/game/environment/seasons";
import type { WeatherState } from "@/game/environment/weather";
import { DEAR_FRIEND, FRIEND } from "@/game/friendship/bonds";
import type { ItemCount, ItemId } from "@/game/items/items";
import { kindWithinReach } from "@/game/interaction/standing";
import type { Plant } from "@/game/plants/plants";
import { countSecrets, SECRETS_TO_READ, WAYSTONE_ID } from "@/game/terrain/moonrest";
import { minuteOfDayAt, phaseAt } from "@/game/time/clock";
import { isDiscoveryId, natureIdOf } from "./definitions";
import type { Found } from "./discoveries";

/** Something that happened in the game. Whoever reports it need not know what the journal makes of it. */
export type GameEvent =
  /** The player turned to something and saw what it is. */
  | { type: "looked"; objectId: string }
  /** The player had a closer look, and read what there was to see. */
  | { type: "inspected"; objectId: string }
  /** The Discover action revealed what was hidden. */
  | { type: "secret-found"; objectId: string }
  | { type: "gathered"; objectId: string; items: readonly ItemCount[] }
  | { type: "crafted"; item: ItemId }
  | { type: "placed"; item: ItemId }
  | { type: "gave"; objectId: string; item: ItemId; isFavourite: boolean }
  /** A creature has grown fonder of the player, and now shows this many hearts. */
  | { type: "grew-closer"; objectId: string; hearts: number }
  /** Time passed while the player was there. `since` is the season they last saw. */
  | { type: "time-passed"; since: Season };

/** The parts of the world that events are read against. */
export interface Scene {
  seed: number;
  tick: number;
  weather: WeatherState;
  plants: readonly Plant[];
  creatures: readonly Creature[];
  /** Left out, nothing has been found yet. */
  discoveries?: readonly { id: string }[];
}

const isGrown = ({ stage }: Plant) => stage === "mature" || stage === "flowering";

function seenAt(scene: Scene, objectId: string): Found[] {
  const creature = scene.creatures.find(({ id }) => id === objectId);
  if (creature) return [{ id: `species:${creature.species}`, about: objectId }, { id: `creature:${objectId}`, about: objectId }, { id: "memory:first-creature", about: objectId }];
  const plant = scene.plants.find(({ id }) => id === objectId);
  if (plant) return [{ id: `plant:${plant.species}`, about: objectId }, ...(plant.species === "moonbell" && isGrown(plant) ? [{ id: "nature:moonbell-dew", about: objectId }] : [])];
  const kind = kindWithinReach(scene, objectId);
  return kind ? [{ id: natureIdOf(kind), about: objectId }] : [];
}

function noticedAt(scene: Scene, objectId: string): Found[] {
  const isNight = phaseAt(minuteOfDayAt(scene.tick)) === "night";
  const creature = scene.creatures.find(({ id }) => id === objectId);
  if (creature) {
    const { species, activity } = creature;
    const found: Found[] = [{ id: `sighting:${species}.${activity}`, about: objectId }];
    if (activity !== "sleeping" && scene.creatures.some((other) => other.id === creature.focus && other.focus === objectId)) found.push({ id: "moment:good-company", about: objectId });
    if (species === "dewdrop" && activity === "splashing" && scene.weather.kind === "rainy") found.push({ id: "moment:rain-dance", about: objectId });
    if (species === "lumi" && activity === "dancing" && isNight) found.push({ id: "moment:light-dance", about: objectId });
    if (species === "nimbling" && activity === "bouncing" && isNight) found.push({ id: "moment:moon-leap", about: objectId });
    return found;
  }
  const plant = scene.plants.find(({ id }) => id === objectId);
  if (plant) return [{ id: `sighting:${plant.species}.${plant.stage}`, about: objectId }, ...(plant.species === "moonbell" && plant.stage === "flowering" && isNight ? [{ id: "moment:late-flower", about: objectId }] : [])];
  const kind = kindWithinReach(scene, objectId);
  return kind && isNight ? [{ id: `night:${kind}`, about: objectId }] : [];
}

/** What an event teaches the player. May list things that are already known, or that nothing is written about. */
export function discoveriesIn(scene: Scene, event: GameEvent): Found[] {
  switch (event.type) {
    case "looked":
      return seenAt(scene, event.objectId);
    case "inspected":
      return [...seenAt(scene, event.objectId), ...noticedAt(scene, event.objectId)];
    case "secret-found": {
      const { objectId } = event;
      const isCreature = scene.creatures.some(({ id }) => id === objectId);
      if (isCreature) return [...seenAt(scene, objectId), { id: `favourite:${objectId}`, about: objectId }];
      if (seenAt(scene, objectId).length === 0) return [];
      // The pictures on the waystone only make sense to someone who knows the island.
      if (objectId === WAYSTONE_ID && countSecrets(scene.discoveries ?? []) < SECRETS_TO_READ) return seenAt(scene, objectId);
      const secret = `secret:${objectId}`;
      return isDiscoveryId(secret) ? [...seenAt(scene, objectId), { id: secret, about: objectId }, { id: "memory:first-discovery", about: secret }] : [];
    }
    case "gathered":
      return [...seenAt(scene, event.objectId), ...event.items.map(({ item }) => ({ id: `collected:${item}`, about: event.objectId })), { id: "memory:first-gathering", about: event.items[0]?.item }];
    case "crafted":
      return [{ id: `made:${event.item}`, about: event.item }, { id: "memory:first-crafted", about: event.item }, ...(event.item === "mushroom-lantern" ? [{ id: "memory:first-lantern", about: event.item }] : [])];
    case "placed":
      return [{ id: "memory:first-decoration", about: event.item }];
    case "gave":
      return [...seenAt(scene, event.objectId), { id: "memory:first-gift", about: event.item }, ...(event.isFavourite ? [{ id: "memory:first-favourite", about: event.objectId }] : [])];
    case "grew-closer":
      return [
        ...(event.hearts >= FRIEND ? [{ id: `befriended:${event.objectId}`, about: event.objectId }, { id: "memory:first-friend", about: event.objectId }] : []),
        ...(event.hearts >= DEAR_FRIEND ? [{ id: "memory:dear-friend", about: event.objectId }] : []),
      ];
    case "time-passed": {
      const season = seasonAt(scene.tick);
      return [...(scene.weather.kind === "rainy" ? [{ id: "memory:first-rain" }] : []), ...(season !== event.since ? [{ id: "memory:first-season", about: season }] : [])];
    }
  }
}
