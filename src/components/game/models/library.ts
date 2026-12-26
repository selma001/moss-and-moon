import type { AssetId } from "@/game/assets/manifest";
import { buildCottage } from "./cottage";
import * as made from "./decorations";
import * as flora from "./flora";
import type { ModelPart } from "./model";
import * as moonrest from "./moonrest";
import * as props from "./props";
import * as trees from "./trees";

const BUILDERS: Record<AssetId, () => ModelPart[]> = {
  cottage: buildCottage,
  garden: props.buildGarden,
  bridge: props.buildBridge,
  lantern: props.buildLantern,
  "blossom-tree": trees.buildBlossomTree,
  "round-tree": trees.buildRoundTree,
  conifer: trees.buildConifer,
  birch: trees.buildBirch,
  bush: trees.buildBush,
  grass: flora.buildGrass,
  fern: flora.buildFern,
  daisy: flora.buildDaisy,
  tulip: flora.buildTulip,
  lavender: flora.buildLavender,
  bluebell: flora.buildBluebell,
  toadstool: flora.buildToadstool,
  glowcap: flora.buildGlowcap,
  "moss-mound": flora.buildMossMound,
  rock: props.buildRock,
  pebble: props.buildPebble,
  "stepping-stone": props.buildSteppingStone,
  reeds: flora.buildReeds,
  "lily-pad": flora.buildLilyPad,
  "water-lily": flora.buildWaterLily,
  vine: flora.buildVine,
  "wooden-planter": made.buildWoodenPlanter,
  "flower-pot": made.buildFlowerPot,
  "wildflower-basket": made.buildWildflowerBasket,
  "stone-birdbath": made.buildStoneBirdbath,
  "seed-feeder": made.buildSeedFeeder,
  "garden-bench": made.buildGardenBench,
  "toadstool-seat": made.buildToadstoolSeat,
  "pebble-path": made.buildPebblePath,
  "mossy-log": made.buildMossyLog,
  "mushroom-lantern": made.buildMushroomLantern,
  "ring-stone": made.buildRingStone,
  "moon-orb": made.buildMoonOrb,
  "reading-stand": made.buildReadingStand,
  "moonstone-lamp": moonrest.buildMoonstoneLamp,
  waystone: moonrest.buildWaystone,
  "float-stone": moonrest.buildFloatStone,
  "silver-willow": moonrest.buildSilverWillow,
  moonstones: moonrest.buildMoonstones,
};

export interface ModelLibrary {
  get(id: AssetId): ModelPart[];
  dispose(): void;
}

/** Builds each model the first time it is needed, then reuses it until the world closes. */
export function createModelLibrary(): ModelLibrary {
  const built = new Map<AssetId, ModelPart[]>();
  return {
    get(id) {
      let parts = built.get(id);
      if (!parts) built.set(id, (parts = BUILDERS[id]()));
      return parts;
    },
    dispose() {
      built.forEach((parts) => parts.forEach(({ geometry }) => geometry.dispose()));
      built.clear();
    },
  };
}
