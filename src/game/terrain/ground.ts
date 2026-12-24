import { createIsland, type Island } from "./island";
import { createLayout, type Layout } from "./layout";

export interface Ground {
  seed: number;
  island: Island;
  layout: Layout;
}

const recent: Ground[] = [];

/** The land of an island and what has always stood on it. Kept while in use, because rules ask for it often. */
export function groundOf(seed: number): Ground {
  const known = recent.find((ground) => ground.seed === seed);
  if (known) return known;
  const island = createIsland(seed);
  const ground = { seed, island, layout: createLayout(island, seed) };
  recent.unshift(ground);
  recent.length = Math.min(recent.length, 3);
  return ground;
}
