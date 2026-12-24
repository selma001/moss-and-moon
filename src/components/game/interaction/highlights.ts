import { type InstancedBufferAttribute, MathUtils } from "three";
import type { AssetId } from "@/game/assets/manifest";
import type { WorldObject } from "@/game/interaction/objects";

const HOVERED = 1;
/** The selection light already marks it, so the object itself glows less. */
const SELECTED = 0.6;

/**
 * Fades the glow of hovered and selected objects in and out. The glow is one
 * number per model copy that the shared materials read, so it needs no extra
 * draw calls, and nothing is touched while nothing changes.
 */
export function createHighlights() {
  const copies = new Map<AssetId, Set<InstancedBufferAttribute>>();
  const surfaces = new Map<string, (level: number) => void>();
  const levels = new Map<string, { object: WorldObject; level: number }>();

  const show = ({ id, parts }: WorldObject, level: number) => {
    surfaces.get(id)?.(level);
    for (const { asset, index } of parts) {
      copies.get(asset)?.forEach((attribute) => {
        attribute.setX(index, level);
        attribute.needsUpdate = true;
      });
    }
  };

  return {
    /** For models drawn as instanced copies. */
    attachCopies(asset: AssetId, attribute: InstancedBufferAttribute) {
      const known = copies.get(asset) ?? new Set();
      copies.set(asset, known.add(attribute));
      // A model that finishes loading late catches up with the current glow.
      levels.forEach(({ object, level }) => show(object, level));
      return () => void known.delete(attribute);
    },
    /** For objects with a renderer of their own, such as water. */
    attachSurface(objectId: string, set: (level: number) => void) {
      surfaces.set(objectId, set);
      return () => void surfaces.delete(objectId);
    },
    /** Call once per frame. */
    update(hovered: WorldObject | null, selected: WorldObject | null, delta: number, calm: boolean) {
      for (const object of [hovered, selected]) {
        if (object && !levels.has(object.id)) levels.set(object.id, { object, level: 0 });
      }
      levels.forEach((entry, id) => {
        const target = id === hovered?.id ? HOVERED : id === selected?.id ? SELECTED : 0;
        if (entry.level === target) {
          if (target === 0) levels.delete(id);
          return;
        }
        const next = calm ? target : MathUtils.damp(entry.level, target, 11, Math.min(delta, 0.1));
        entry.level = Math.abs(next - target) < 0.005 ? target : next;
        show(entry.object, entry.level);
      });
    },
  };
}

export type Highlights = ReturnType<typeof createHighlights>;
