import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import { MathUtils } from "three";
import type { AssetId } from "@/game/assets/manifest";
import { regrowthOf } from "@/game/gathering/gathering";
import type { WorldObject } from "@/game/interaction/objects";
import { type Decoration, footprintAt } from "@/game/placement/decorations";
import type { Placement } from "@/game/terrain/layout";
import { selectWorld, useWorldStore } from "@/store/world-store";
import { useSceneKit } from "../assets/scene-kit";

/** What a thing looks like right after something was taken: every how many copies are smaller, and how small. */
const PICKED: Partial<Record<AssetId, { every: number; to: number }>> = {
  daisy: { every: 3, to: 0.3 },
  tulip: { every: 3, to: 0.35 },
  lavender: { every: 3, to: 0.4 },
  bluebell: { every: 3, to: 0.35 },
  toadstool: { every: 2, to: 0.4 },
  glowcap: { every: 3, to: 0.4 },
  reeds: { every: 1, to: 0.65 },
  moonstones: { every: 1, to: 0.72 },
};
/** Small growth that gives way to whatever is put on top of it. */
const YIELDING = ["grass", "daisy", "tulip", "lavender", "bluebell", "fern", "moss-mound", "pebble", "stepping-stone"] as const;
const HIDDEN = 1e-4;

interface UpkeepProps {
  objects: readonly WorldObject[];
  placements: Partial<Record<AssetId, readonly Placement[]>>;
  grass: readonly Placement[];
  decorations: readonly Decoration[];
  calm: boolean;
}

/** Keeps the greenery in step with what the player does: picked flowers grow back, and grass makes room for decorations. */
export function Upkeep({ objects, placements, grass, decorations, calm }: UpkeepProps) {
  const { trims } = useSceneKit();
  const byId = useMemo(() => new Map(objects.map((object) => [object.id, object])), [objects]);
  const covered = useRef(new Set<string>());
  /** Things that were gathered from, and how large their picked copies are drawn. */
  const levels = useRef(new Map<string, number>());
  const arriving = useRef<{ asset: AssetId; index: number; age: number } | null>(null);
  const known = useRef(decorations);

  useLayoutEffect(() => {
    const patches = decorations.flatMap((decoration) => footprintAt(decoration.item, decoration));
    const under = covered.current;
    under.clear();
    for (const asset of YIELDING) {
      (asset === "grass" ? grass : (placements[asset] ?? [])).forEach(({ x, z }, i) => {
        if (patches.some((patch) => (x - patch.x) ** 2 + (z - patch.z) ** 2 < (patch.radius + 0.05) ** 2)) under.add(`${asset}:${i}`);
      });
    }
    under.forEach((key) => {
      const [asset, index] = key.split(":") as [AssetId, string];
      trims.set(asset, Number(index), HIDDEN);
    });
    return () =>
      under.forEach((key) => {
        const [asset, index] = key.split(":") as [AssetId, string];
        trims.set(asset, Number(index), 1);
      });
  }, [decorations, grass, placements, trims]);

  // Something new settles into place.
  useLayoutEffect(() => {
    const last = decorations.at(-1);
    if (last && decorations.length === known.current.length + 1 && !calm) arriving.current = { asset: last.item, index: decorations.filter(({ item }) => item === last.item).length - 1, age: 0 };
    known.current = decorations;
    return () => {
      if (arriving.current) trims.set(arriving.current.asset, arriving.current.index, 1);
      arriving.current = null;
    };
  }, [decorations, trims, calm]);

  useFrame((_, delta) => {
    const step = Math.min(delta, 0.1);
    const arrival = arriving.current;
    if (arrival) {
      arrival.age = Math.min(arrival.age + step / 0.5, 1);
      const t = arrival.age - 1;
      // Overshoots a little, then settles.
      trims.set(arrival.asset, arrival.index, arrival.age === 1 ? 1 : Math.max(1 + 2.4 * t ** 3 + 1.4 * t ** 2, 0.05));
      if (arrival.age === 1) arriving.current = null;
    }

    const world = selectWorld(useWorldStore.getState());
    const shown = levels.current;
    if (!world || (world.gathered.length === 0 && shown.size === 0)) return;
    for (const { objectId } of world.gathered) if (!shown.has(objectId)) shown.set(objectId, 1);
    shown.forEach((level, id) => {
      const entry = world.gathered.find(({ objectId }) => objectId === id);
      const target = entry ? regrowthOf(entry, world.tick) : 1;
      const next = calm || Math.abs(level - target) < 0.004 ? target : MathUtils.damp(level, target, 7, step);
      if (next === level && target < 1) return;
      if (next === 1) shown.delete(id);
      else shown.set(id, next);
      byId.get(id)?.parts.forEach(({ asset, index }, i) => {
        const look = PICKED[asset];
        if (look && i % look.every === 0 && !covered.current.has(`${asset}:${index}`)) trims.set(asset, index, look.to + (1 - look.to) * next);
      });
    });
  });

  return null;
}
