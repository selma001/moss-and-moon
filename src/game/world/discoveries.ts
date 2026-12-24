/** Something the player has found. Part of the save. The tick lets a journal tell when it happened. */
export interface Discovery {
  objectId: string;
  tick: number;
}

export const isDiscovered = (discoveries: readonly Discovery[], objectId: string) => discoveries.some((found) => found.objectId === objectId);

/** Oldest first. Finding the same thing again changes nothing and returns the same list. */
export function addDiscovery(discoveries: readonly Discovery[], objectId: string, tick: number): readonly Discovery[] {
  return isDiscovered(discoveries, objectId) ? discoveries : [...discoveries, { objectId, tick }];
}
