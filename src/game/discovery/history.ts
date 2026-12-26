import { itemOf, type ItemId } from "@/game/items/items";
import type { Decoration } from "@/game/placement/decorations";
import type { Inventory } from "@/game/items/inventory";
import type { Gathered } from "@/game/gathering/gathering";
import { type Discovery, type Found, register } from "./discoveries";
import { discoveriesIn, type Scene } from "./events";

/** The parts of a version 4 world that tell about the past. */
export interface Version4 extends Omit<Scene, "discoveries"> {
  /** Only the secrets were kept then. */
  discoveries: readonly { objectId: string; tick: number }[];
  inventory: Inventory;
  gathered: readonly Gathered[];
  decorations: readonly Decoration[];
}

/**
 * What the player must have found out before there was a journal, and nothing else: the secrets with
 * their own dates, and what is in the satchel or on the island, marked as having happened earlier.
 */
export function rememberVersion4(world: Version4): readonly Discovery[] {
  const { tick: now } = world;
  // Nothing found back then depends on what had been found before it.
  const scene: Scene = { ...world, discoveries: [] };
  let discoveries: readonly Discovery[] = [];
  const earlier = (found: readonly Found[], tick: number) => void (discoveries = register(discoveries, found.map((discovery) => ({ ...discovery, isEarlier: true })), tick));

  for (const { objectId, tick } of [...world.discoveries].sort((a, b) => a.tick - b.tick)) {
    const found = discoveriesIn(scene, { type: "secret-found", objectId });
    const isDated = ({ id }: Found) => /^(secret|favourite):/.test(id) || id === "memory:first-discovery";
    // How grown the moonbell was at the time is not known.
    earlier(found.filter((discovery) => !isDated(discovery) && discovery.id !== "nature:moonbell-dew"), tick);
    discoveries = register(discoveries, found.filter(isDated), tick);
  }

  for (const { objectId, gatheredAt } of world.gathered) earlier(discoveriesIn(scene, { type: "gathered", objectId, items: [] }).filter(({ id }) => id !== "memory:first-gathering"), gatheredAt);

  const isCrafted = (item: ItemId) => itemOf(item).category === "crafted";
  const placed = world.decorations.map(({ item }) => item);
  const owned = [...placed, ...world.inventory.map(({ item }) => item)];
  const taken = owned.filter((item) => !isCrafted(item));
  if (taken.length > 0) earlier(discoveriesIn(scene, { type: "gathered", objectId: "", items: taken.map((item) => ({ item, count: 1 })) }).map(({ id }) => ({ id })), now);
  // Which of several things came first is not known, so the memories do not say.
  const unnamed = (found: readonly Found[]) => found.map(({ id, about }) => (id.startsWith("memory:") ? { id } : { id, about }));
  for (const item of owned.filter(isCrafted)) earlier(unnamed(discoveriesIn(scene, { type: "crafted", item })), now);
  if (placed[0]) earlier(unnamed(discoveriesIn(scene, { type: "placed", item: placed[0] })), now);

  return [...discoveries].sort((a, b) => a.tick - b.tick);
}
