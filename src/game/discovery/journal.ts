import { type Discovery, register } from "./discoveries";
import { discoveriesIn, type GameEvent, type Scene } from "./events";
import { type CoverId, isCoverUnlocked, isReached, type Journal, type MilestoneId, MILESTONE_IDS, progressOf, type Progressing } from "./milestones";

type Journaled = Scene & Progressing & { discoveries: readonly Discovery[]; journal: Journal };

/**
 * Writes down what an event means for the player: new discoveries, then the milestones they complete.
 * Returns the very same world when there is nothing new, so it is cheap to call for every event.
 */
export function record<W extends Journaled>(world: W, event: GameEvent): W {
  const discoveries = register(world.discoveries, discoveriesIn(world, event), world.tick);
  const next = discoveries === world.discoveries ? world : { ...world, discoveries };
  const reached = MILESTONE_IDS.filter((id) => !isReached(next.journal, id) && progressOf(next, id).count >= progressOf(next, id).goal);
  if (reached.length === 0) return next;
  return { ...next, journal: { ...next.journal, milestones: [...next.journal.milestones, ...reached.map((id) => ({ id, tick: world.tick }))] } };
}

/** The player has looked through the journal, so nothing in it is new any more. */
export const markRead = ({ journal, discoveries }: Pick<Journaled, "journal" | "discoveries">): Journal => (journal.read === discoveries.length ? journal : { ...journal, read: discoveries.length });

/** Changes the title or the cover. Whatever has not been unlocked is left as it was. */
export function dress(journal: Journal, wish: { title?: MilestoneId | null; cover?: CoverId }): Journal {
  const title = wish.title === undefined || (wish.title !== null && !isReached(journal, wish.title)) ? journal.title : wish.title;
  const cover = wish.cover === undefined || !isCoverUnlocked(journal, wish.cover) ? journal.cover : wish.cover;
  return title === journal.title && cover === journal.cover ? journal : { ...journal, title, cover };
}
