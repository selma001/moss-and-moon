import type { GameSession } from "@/game/session/game-session";

/** What the player can ask of the island. Only the running game session changes it. */
export type WorldActions = Pick<GameSession, "report" | "readJournal" | "dressJournal" | "meet" | "talkTo" | "gather" | "craft" | "place" | "putAway" | "give">;

let current: WorldActions | undefined;

/** Connects the running session. Returns a function that disconnects it. */
export function connectWorld(actions: WorldActions): () => void {
  current = actions;
  return () => {
    if (current === actions) current = undefined;
  };
}

/** Undefined while no island is open. */
export const worldActions = () => current;
