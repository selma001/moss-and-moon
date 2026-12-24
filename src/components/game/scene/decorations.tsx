import { useMemo } from "react";
import { type Decoration, DECORATION_IDS } from "@/game/placement/decorations";
import type { Island } from "@/game/terrain/island";
import type { Placement } from "@/game/terrain/layout";
import { Asset } from "../assets/asset";

/** Everything the player has placed, with one draw call per kind. */
export function Decorations({ decorations, island }: { decorations: readonly Decoration[]; island: Island }) {
  const kinds = useMemo(
    () =>
      DECORATION_IDS.flatMap((item) => {
        const placements = decorations.filter((decoration) => decoration.item === item).map(({ x, z, turn }): Placement => ({ x, y: island.heightAt(x, z), z, turn, scale: 1, shade: 0 }));
        return placements.length > 0 ? [{ item, placements }] : [];
      }),
    [decorations, island],
  );
  return kinds.map(({ item, placements }) => <Asset key={item} id={item} placements={placements} castShadow={item !== "pebble-path"} />);
}
