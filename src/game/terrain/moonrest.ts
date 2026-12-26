/**
 * Moonrest: a small second island, beyond the blossom tree.
 *
 * It has always been there, and can be seen from anywhere. The way over appears once the
 * waystone has been understood. Nothing about that is saved separately: it follows from the
 * discoveries, so the bridge and the journal can never disagree.
 */

export const MOONREST = { x: 8.06, z: -6.25, radius: 2.2 } as const;

/** The old stone on the shore that still points at Moonrest. */
export const WAYSTONE = { x: 3.72, z: -1.52, turn: 0.62 } as const;
export const WAYSTONE_ID = "waystone-1";
/** The secret whose discovery opens the way. */
export const WAYSTONE_SECRET = `secret:${WAYSTONE_ID}`;

/** Where things stand on Moonrest, measured from its middle. */
export const MOONREST_PLACES = {
  willow: { x: 0.6, z: -0.8, turn: 0.5 },
  crystals: { x: 1.22, z: 0.52, turn: -0.4 },
} as const;

export const isBridgeOpen = (discoveries: readonly { id: string }[]): boolean => discoveries.some(({ id }) => id === WAYSTONE_SECRET);

/** How many secrets of the island one has to know to read the pictures on the waystone. */
export const SECRETS_TO_READ = 3;
export const countSecrets = (discoveries: readonly { id: string }[]): number => discoveries.filter(({ id }) => id.startsWith("secret:")).length;
