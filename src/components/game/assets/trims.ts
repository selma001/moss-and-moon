import type { AssetId } from "@/game/assets/manifest";

type Resize = (index: number, size: number) => void;

/**
 * Makes single model copies smaller for a while: flowers that were picked, or grass under a bench.
 * Only the copies that change are touched, and nothing is rendered again by React.
 */
export function createTrims() {
  /** Only copies that are not at their full size. */
  const sizes = new Map<AssetId, Map<number, number>>();
  const copies = new Map<AssetId, Set<Resize>>();

  const sizeOf = (asset: AssetId, index: number) => sizes.get(asset)?.get(index) ?? 1;
  return {
    sizeOf,
    set(asset: AssetId, index: number, size: number) {
      if (sizeOf(asset, index) === size) return;
      let known = sizes.get(asset);
      if (!known) sizes.set(asset, (known = new Map()));
      if (size === 1) known.delete(index);
      else known.set(index, size);
      copies.get(asset)?.forEach((resize) => resize(index, size));
    },
    /** For whoever draws the copies. */
    attach(asset: AssetId, resize: Resize) {
      const known = copies.get(asset) ?? new Set();
      copies.set(asset, known.add(resize));
      return () => void known.delete(resize);
    },
  };
}

export type Trims = ReturnType<typeof createTrims>;
