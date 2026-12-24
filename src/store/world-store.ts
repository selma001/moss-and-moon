import { create } from "zustand";
import type { WorldState } from "@/game/world/world";

/** How the player came to be on this island, used for the greeting. */
export type Arrival =
  | { kind: "new" }
  | { kind: "returned"; ticksAway: number }
  | { kind: "restored-backup" }
  | { kind: "replaced-damaged" };

export type Persistence =
  | { kind: "pending" }
  | { kind: "saved" }
  | { kind: "failed" }
  /** Storage could not be opened, so nothing is saved this session. */
  | { kind: "unavailable" };

export type SessionView =
  | { phase: "loading" }
  | { phase: "blocked"; reason: "newer-version" }
  | { phase: "ready"; world: WorldState; arrival: Arrival };

interface WorldStore {
  session: SessionView;
  persistence: Persistence;
}

/** Written only by the game session. Components read it through selectors. */
export const useWorldStore = create<WorldStore>(() => ({
  session: { phase: "loading" },
  persistence: { kind: "pending" },
}));

export const selectWorld = (state: WorldStore) =>
  state.session.phase === "ready" ? state.session.world : undefined;
