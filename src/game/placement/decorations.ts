import type { ItemId } from "@/game/items/items";

/** A round patch of ground. */
export interface Patch {
  x: number;
  z: number;
  radius: number;
}

export interface DecorationShape {
  /** The ground it covers, as round patches: distance to its right, distance to its front, radius. */
  footprint: readonly (readonly [right: number, front: number, radius: number])[];
  height: number;
  /** Lies flat, so creatures walk over it and it may lie on the footpath. */
  isFlat?: boolean;
  /** What a closer look shows, by day and, where it differs, after dark. */
  closer: { day: string; night?: string };
}

/** Every item that can be placed. Each needs a model of the same name in game/assets/manifest.ts. */
export const DECORATIONS = {
  "wooden-planter": { footprint: [[-0.2, 0, 0.17], [0.2, 0, 0.17]], height: 0.45, closer: { day: "The daisies have already turned to face the light." } },
  "flower-pot": { footprint: [[0, 0, 0.19]], height: 0.55, closer: { day: "Three tulips, still folded into neat cups." } },
  "wildflower-basket": { footprint: [[0, 0, 0.22]], height: 0.5, closer: { day: "Daisies, a tulip, lavender and bluebells, all at once." } },
  "stone-birdbath": { footprint: [[0, 0, 0.27]], height: 0.62, closer: { day: "The water is clear enough to see the bottom of the bowl." } },
  "seed-feeder": { footprint: [[0, 0, 0.2]], height: 0.95, closer: { day: "The tray is full of striped seeds." } },
  "garden-bench": { footprint: [[-0.27, 0, 0.21], [0, 0, 0.21], [0.27, 0, 0.21]], height: 0.5, closer: { day: "The seat is smooth. Somebody took their time with this." } },
  "toadstool-seat": { footprint: [[0, 0, 0.22]], height: 0.4, closer: { day: "The pale spots are painted by nature, and slightly raised." } },
  "pebble-path": { footprint: [[-0.12, 0, 0.17], [0.14, 0, 0.17]], height: 0.05, isFlat: true, closer: { day: "Each stone sits snugly in the grass." } },
  "mossy-log": { footprint: [[-0.28, 0, 0.19], [0, 0, 0.19], [0.28, 0, 0.19]], height: 0.36, closer: { day: "Rings show at the sawn end, and small toadstools grow along one side." } },
  "mushroom-lantern": { footprint: [[0, 0, 0.18]], height: 0.85, closer: { day: "The glowcap sways a little on its thread.", night: "It gives a soft violet light, and never burns down." } },
  "ring-stone": { footprint: [[0, 0, 0.24]], height: 0.72, closer: { day: "A ring is carved into the front. It is only just visible by day.", night: "The ring is alight, in the same colour as the glowcaps." } },
  "moon-orb": { footprint: [[0, 0, 0.21]], height: 0.72, closer: { day: "Petals are folded around the globe, as if to keep it warm.", night: "It has filled up with light, like a small moon." } },
  "reading-stand": { footprint: [[0, 0, 0.23]], height: 0.62, closer: { day: "The book is open at a drawing of the island. A sprig of lavender keeps the page." } },
  "moonstone-lamp": { footprint: [[0, 0, 0.21]], height: 0.62, closer: { day: "The crystals lean together, and the petals around them never wilt.", night: "Cool light fills the crystals and spills over the petals." } },
} as const satisfies Partial<Record<ItemId, DecorationShape>>;

export type DecorationId = keyof typeof DECORATIONS;
export const DECORATION_IDS = Object.keys(DECORATIONS) as [DecorationId, ...DecorationId[]];
export const isDecorationId = (item: string): item is DecorationId => Object.hasOwn(DECORATIONS, item);
export const shapeOf = (item: DecorationId): DecorationShape => DECORATIONS[item];

/** Where something stands and which way it faces. */
export interface Pose {
  x: number;
  z: number;
  /** Rotation around the vertical axis. */
  turn: number;
}

/** Something the player has put on the island. Part of the save. */
export interface Decoration extends Pose {
  id: string;
  item: DecorationId;
}

/** Keeps the island light to draw, and roomy for those who live there. */
export const MAX_DECORATIONS = 40;

/** The patches of ground a decoration covers. */
export function footprintAt(item: DecorationId, { x, z, turn }: Pose): Patch[] {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return shapeOf(item).footprint.map(([right, front, radius]) => ({ x: x + right * cos + front * sin, z: z + front * cos - right * sin, radius }));
}

/** Ground that creatures have to walk around. */
export const obstaclesOf = (decorations: readonly Omit<Decoration, "id">[]): Patch[] => decorations.flatMap((decoration) => (shapeOf(decoration.item).isFlat ? [] : footprintAt(decoration.item, decoration)));
