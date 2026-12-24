import { groundOf } from "@/game/terrain/ground";
import { type KindId, KINDS } from "./kinds";
import { createIslandObjects } from "./objects";

const known = new WeakMap<object, ReadonlyMap<string, KindId>>();

/** What has always stood on an island, by object id. Living plants, creatures and decorations are kept in the world instead. */
export function standingOn(seed: number): ReadonlyMap<string, KindId> {
  const { island, layout } = groundOf(seed);
  let kinds = known.get(layout);
  if (!kinds) {
    const kindIds = new Map(Object.entries(KINDS).map(([id, kind]) => [kind as object, id as KindId]));
    kinds = new Map(createIslandObjects(island, layout).map(({ id, kind }) => [id, kindIds.get(kind)!]));
    known.set(layout, kinds);
  }
  return kinds;
}
