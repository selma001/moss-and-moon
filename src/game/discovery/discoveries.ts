import { isDiscoveryId } from "./definitions";

/**
 * One thing the player has found out. Part of the save. Records are only ever added, oldest first,
 * and each id appears once. What an id means is in definitions.ts.
 */
export interface Discovery {
  id: string;
  /** When it happened, on the world clock. */
  tick: number;
  /** Whom or what it was about, where the id does not say: a creature, an item, a season. */
  about?: string | undefined;
  /** It happened before the journal existed, at the latest by this tick. */
  isEarlier?: boolean | undefined;
}

/** A discovery that has not been written down yet. */
export type Found = Omit<Discovery, "tick">;

export const has = (discoveries: readonly Discovery[], id: string) => discoveries.some((found) => found.id === id);

/** Whether the secret of an object, or the favourite place of a creature, has been found. */
export const isDiscovered = (discoveries: readonly Discovery[], objectId: string) => discoveries.some(({ id }) => id === `secret:${objectId}` || id === `favourite:${objectId}`);

/**
 * The only way anything is written down. Leaves out what is already known and whatever is not in the
 * definitions, and returns the same list when nothing is left.
 */
export function register(discoveries: readonly Discovery[], found: readonly Found[], tick: number): readonly Discovery[] {
  const known = new Set(discoveries.map(({ id }) => id));
  const added: Discovery[] = [];
  for (const discovery of found) {
    if (known.has(discovery.id) || !isDiscoveryId(discovery.id)) continue;
    known.add(discovery.id);
    added.push({ ...discovery, tick });
  }
  return added.length > 0 ? [...discoveries, ...added] : discoveries;
}
