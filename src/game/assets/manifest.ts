/**
 * Every object that can stand on the island.
 *
 * `url: null` means the model is built in code (src/components/game/models).
 * To replace one, put a GLB in public/models and set its url here. The code-built
 * version stays as the stand-in while the file loads, or if it cannot be loaded.
 * docs: "Models" in ARCHITECTURE.md
 */
export const ASSETS = {
  cottage: { url: null },
  garden: { url: null },
  bridge: { url: null },
  lantern: { url: "/models/lantern.glb" },
  "blossom-tree": { url: null },
  "round-tree": { url: null },
  conifer: { url: null },
  birch: { url: null },
  bush: { url: null },
  grass: { url: null },
  fern: { url: null },
  daisy: { url: null },
  tulip: { url: null },
  lavender: { url: null },
  bluebell: { url: null },
  toadstool: { url: null },
  glowcap: { url: null },
  "moss-mound": { url: null },
  rock: { url: null },
  pebble: { url: null },
  "stepping-stone": { url: null },
  reeds: { url: null },
  "lily-pad": { url: null },
  "water-lily": { url: null },
  vine: { url: null },
  // On and around Moonrest.
  waystone: { url: null },
  "float-stone": { url: null },
  "silver-willow": { url: null },
  moonstones: { url: null },
  // What the player makes. Each has a footprint in game/placement/decorations.ts.
  "wooden-planter": { url: null },
  "flower-pot": { url: null },
  "wildflower-basket": { url: null },
  "stone-birdbath": { url: null },
  "seed-feeder": { url: null },
  "garden-bench": { url: null },
  "toadstool-seat": { url: null },
  "pebble-path": { url: null },
  "mossy-log": { url: null },
  "mushroom-lantern": { url: null },
  "ring-stone": { url: null },
  "moon-orb": { url: null },
  "reading-stand": { url: null },
  "moonstone-lamp": { url: null },
} as const satisfies Record<string, { url: `/models/${string}.glb` | null }>;

export type AssetId = keyof typeof ASSETS;
