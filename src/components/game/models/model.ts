import type { BufferGeometry, Material } from "three";

/** The shared materials. A GLB material with one of these names is swapped for the shared one. */
export const MATERIAL_NAMES = ["solid", "canopy", "grass", "window", "spirit", "crafted"] as const;
export type MaterialName = (typeof MATERIAL_NAMES)[number];

/** One mesh of a model. Each part costs one draw call, however many copies stand on the island. */
export interface ModelPart {
  geometry: BufferGeometry;
  material: MaterialName | Material;
}
