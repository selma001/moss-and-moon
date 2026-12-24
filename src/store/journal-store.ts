import { create } from "zustand";
import { definitionOf, type DiscoveryCategory } from "@/game/discovery/definitions";
import { type MilestoneId } from "@/game/discovery/milestones";
import { pagesOf } from "@/game/discovery/pages";
import { worldActions } from "./world-actions";
import { selectWorld, useWorldStore } from "./world-store";

export type JournalSection = "journey" | DiscoveryCategory;

/** Tells the player that something was written down. */
export type JournalNews = { key: string; kind: "entries"; titles: readonly string[]; section: JournalSection } | { key: string; kind: "milestone"; id: MilestoneId };

interface JournalView {
  isOpen: boolean;
  section: JournalSection;
  /** The entry that is open, by discovery id. */
  entry: string | null;
  /** One at a time, oldest first. */
  news: readonly JournalNews[];
}

/** Written only through `journal` below. What the journal contains is in the world, not here. */
export const useJournalStore = create<JournalView>(() => ({ isOpen: false, section: "journey", entry: null, news: [] }));

export const journal = {
  open(section?: JournalSection) {
    useJournalStore.setState((view) => ({ isOpen: true, section: section ?? view.section, entry: section ? null : view.entry, news: [] }));
  },
  /** Whatever was new has now been seen. */
  close() {
    if (!useJournalStore.getState().isOpen) return;
    useJournalStore.setState({ isOpen: false });
    worldActions()?.readJournal();
  },
  turnTo: (section: JournalSection) => useJournalStore.setState({ section, entry: null }),
  show: (entry: string | null) => useJournalStore.setState({ entry }),
  forget: (key: string) => useJournalStore.setState(({ news }) => ({ news: news.filter((item) => item.key !== key) })),
};

// The journal reacts to the world. Nothing that happens in the game has to know about it.
useWorldStore.subscribe((state, before) => {
  const [now, then] = [selectWorld(state), selectWorld(before)];
  if (now === then) return;
  if (!now || !then || now.seed !== then.seed || now.createdAt !== then.createdAt) {
    if (then) useJournalStore.setState({ news: [], entry: null });
    return;
  }
  const news: JournalNews[] = [];
  if (now.discoveries !== then.discoveries) {
    const added = now.discoveries.slice(then.discoveries.length).filter(({ id }) => definitionOf(id)?.form === "entry");
    const last = added.at(-1);
    if (last) {
      const titles = added.map(({ id }) => pagesOf(now, definitionOf(id)!.category).find((page) => page.id === id)?.title ?? "");
      news.push({ key: last.id, kind: "entries", titles: titles.filter(Boolean), section: definitionOf(added[0]!.id)!.category });
    }
  }
  if (now.journal.milestones !== then.journal.milestones) for (const { id } of now.journal.milestones.slice(then.journal.milestones.length)) news.push({ key: `milestone:${id}`, kind: "milestone", id });
  // Quick finds replace each other. A milestone waits its turn.
  if (news.length > 0) useJournalStore.setState((view) => ({ news: [...view.news.filter(({ kind }) => kind === "milestone"), ...news] }));
});
