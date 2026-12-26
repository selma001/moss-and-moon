/** The life of a plant, in order. Flowering ends too: the plant rests as mature, then flowers again. */
export const GROWTH_STAGES = ["seed", "sprout", "young", "mature", "flowering"] as const;
export type GrowthStage = (typeof GROWTH_STAGES)[number];

export interface Species {
  /** In-game days each stage takes when everything suits the plant. Real conditions roughly double it. */
  days: Record<GrowthStage, number>;
  /** The sunlight it likes best, and how far from that it still copes. */
  light: { best: number; tolerance: number };
  /** How well it grows after dark, from 0 to 1. */
  nightGrowth: number;
  /** The warmth it likes best, and how far from that it still copes. */
  warmth: { best: number; tolerance: number };
  /** Share of its water a grown plant uses in one day of full sun. */
  thirst: number;
  /** Below this water level it grows more slowly. */
  dryBelow: number;
}

/** Data only: tune a species here, or add one together with its model in `models/plants.ts`. */
export const SPECIES = {
  /** Magical. Sleeps through bright days and grows under the moon. */
  moonbell: {
    days: { seed: 0.6, sprout: 0.9, young: 2, mature: 1.5, flowering: 4 },
    light: { best: 0.25, tolerance: 0.7 }, nightGrowth: 1, warmth: { best: 0.45, tolerance: 0.5 }, thirst: 0.4, dryBelow: 0.3,
  },
  /** Loves heat and open sky, and drinks a lot. */
  sunflower: {
    days: { seed: 0.4, sprout: 0.6, young: 1.6, mature: 0.8, flowering: 4 },
    light: { best: 1.15, tolerance: 0.95 }, nightGrowth: 0.1, warmth: { best: 0.75, tolerance: 0.45 }, thirst: 0.75, dryBelow: 0.4,
  },
  /** Prefers clouds and shade to full sun. */
  foxglove: {
    days: { seed: 0.5, sprout: 0.8, young: 1.5, mature: 1, flowering: 3 },
    light: { best: 0.5, tolerance: 0.75 }, nightGrowth: 0.35, warmth: { best: 0.48, tolerance: 0.4 }, thirst: 0.45, dryBelow: 0.35,
  },
  /** Quick, brief, and hardly ever thirsty. */
  poppy: {
    days: { seed: 0.3, sprout: 0.4, young: 0.7, mature: 0.5, flowering: 2 },
    light: { best: 1, tolerance: 0.9 }, nightGrowth: 0.15, warmth: { best: 0.55, tolerance: 0.45 }, thirst: 0.28, dryBelow: 0.15,
  },
  /** Slow and lush. Sulks as soon as it is dry. */
  hydrangea: {
    days: { seed: 0.7, sprout: 1, young: 2.2, mature: 1.2, flowering: 5 },
    light: { best: 0.65, tolerance: 0.75 }, nightGrowth: 0.3, warmth: { best: 0.55, tolerance: 0.4 }, thirst: 0.9, dryBelow: 0.5,
  },
  /** Only on Moonrest. Opens after dark, like the moonbell, but likes a little sun as well. */
  starflower: {
    days: { seed: 0.5, sprout: 0.8, young: 1.6, mature: 1, flowering: 3 },
    light: { best: 0.4, tolerance: 0.75 }, nightGrowth: 0.9, warmth: { best: 0.45, tolerance: 0.5 }, thirst: 0.35, dryBelow: 0.25,
  },
  /** Only on Moonrest. Low, patient, and at its best in cool weather. */
  cloudberry: {
    days: { seed: 0.6, sprout: 0.8, young: 1.4, mature: 1, flowering: 4 },
    light: { best: 0.7, tolerance: 0.8 }, nightGrowth: 0.4, warmth: { best: 0.4, tolerance: 0.5 }, thirst: 0.5, dryBelow: 0.35,
  },
} as const satisfies Record<string, Species>;

export type SpeciesId = keyof typeof SPECIES;
/** Plants that give off light, and draw whoever likes that. */
export const isGlowing = (species: SpeciesId) => species === "moonbell" || species === "starflower";
export const SPECIES_IDS = Object.keys(SPECIES) as [SpeciesId, ...SpeciesId[]];
