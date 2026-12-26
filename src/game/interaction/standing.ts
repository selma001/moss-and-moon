import { groundOf } from "@/game/terrain/ground";
import { isBridgeOpen } from "@/game/terrain/moonrest";
import { type KindId, KINDS } from "./kinds";
import { createIslandObjects } from "./objects";

interface Standing {
  kinds: ReadonlyMap<string, KindId>;
  onMoonrest: ReadonlySet<string>;
}
const known = new WeakMap<object, Standing>();

/** What has always stood on an island, by object id. Living plants, creatures and decorations are kept in the world instead. */
export const standingOn = (seed: number): ReadonlyMap<string, KindId> => surveyOf(seed).kinds;

/** What an object is, if it always stood there and the player can get to it. */
export function kindWithinReach({ seed, discoveries = [] }: { seed: number; discoveries?: readonly { id: string }[] }, objectId: string): KindId | undefined {
  const { kinds, onMoonrest } = surveyOf(seed);
  return onMoonrest.has(objectId) && !isBridgeOpen(discoveries) ? undefined : kinds.get(objectId);
}

function surveyOf(seed: number): Standing {
  const { island, layout } = groundOf(seed);
  let standing = known.get(layout);
  if (!standing) {
    const kindIds = new Map(Object.entries(KINDS).map(([id, kind]) => [kind as object, id as KindId]));
    const objects = createIslandObjects(island, layout);
    standing = {
      kinds: new Map(objects.map(({ id, kind }) => [id, kindIds.get(kind)!])),
      onMoonrest: new Set(objects.flatMap(({ id, isOnMoonrest }) => (isOnMoonrest ? [id] : []))),
    };
    known.set(layout, standing);
  }
  return standing;
}
