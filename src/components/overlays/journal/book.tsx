import { useMemo } from "react";
import { CloseIcon } from "@/components/ui/icons";
import { definitionOf, DISCOVERY_CATEGORIES } from "@/game/discovery/definitions";
import { countNew } from "@/game/discovery/pages";
import { journal, type JournalSection, useJournalStore } from "@/store/journal-store";
import { selectWorld, useWorldStore } from "@/store/world-store";
import { EntryArt } from "./art";
import { CategoryView } from "./category-view";
import { JourneyView } from "./journey-view";

const SECTIONS = [
  { id: "journey", label: "Journey", art: "seasons" },
  { id: "creatures", label: "Creatures", art: "puffkin" },
  { id: "plants", label: "Plants", art: "poppy" },
  { id: "nature", label: "Nature", art: "toadstool" },
  { id: "secrets", label: "Secrets", art: "moon-orb" },
  { id: "memories", label: "Memories", art: "wildflower-basket" },
] as const satisfies readonly { id: JournalSection; label: string; art: string }[];

/** Everything inside the cover. It is only there while the journal is open. */
export default function Book() {
  const section = useJournalStore((state) => state.section);
  // Only what the journal tells about, so that a creature taking a step does not redraw every page.
  const discoveries = useWorldStore((state) => selectWorld(state)?.discoveries);
  const kept = useWorldStore((state) => selectWorld(state)?.journal);
  const bonds = useWorldStore((state) => selectWorld(state)?.bonds);
  const friendships = useWorldStore((state) => selectWorld(state)?.friendships);
  const decorations = useWorldStore((state) => selectWorld(state)?.decorations);
  const islandName = useWorldStore((state) => selectWorld(state)?.islandName);
  const residents = useWorldStore((state) => selectWorld(state)?.creatures.map(({ id }) => id).join());
  // eslint-disable-next-line react-hooks/exhaustive-deps -- who lives here only changes with this text; what they are doing is not in the journal
  const creatures = useMemo(() => selectWorld(useWorldStore.getState())?.creatures ?? [], [residents, islandName]);
  if (!discoveries || !kept || !bonds || !friendships || !decorations || !islandName) return null;

  const subject = { discoveries, journal: kept, creatures, bonds, friendships };
  const fresh = new Set(countNew(subject) > 0 ? discoveries.slice(kept.read).flatMap(({ id }) => definitionOf(id)?.category ?? []) : []);

  return (
    <div className="flex h-full flex-col p-2.5 pt-2 sm:p-3.5 sm:pt-2.5">
      <header className="flex shrink-0 items-end gap-2">
        <div role="tablist" aria-label="Sections" className="flex min-w-0 flex-1 items-end gap-0.5 sm:gap-1.5 sm:pl-5">
          {SECTIONS.map(({ id, label, art }) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`journal-tab-${id}`}
              aria-controls="journal-pages"
              aria-selected={section === id}
              title={id === "journey" ? "Journey" : DISCOVERY_CATEGORIES[id]}
              onClick={() => journal.turnTo(id)}
              className="relative flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-t-2xl bg-white/25 px-0.5 pt-1.5 pb-1 text-parchment transition-[background-color,padding] duration-200 hover:bg-white/35 aria-selected:bg-[#fbf3e6] aria-selected:pb-2.5 aria-selected:text-forest lg:flex-none lg:flex-row lg:gap-2 lg:px-3.5 lg:py-1.5"
            >
              <EntryArt picture={{ of: art }} className="size-6 shrink-0 lg:size-7" />
              <span className="max-w-full truncate text-[0.64rem] leading-tight font-bold max-sm:tracking-tight sm:text-sm lg:font-display lg:text-[1.05rem]">{label}</span>
              {id !== "journey" && fresh.has(id) && (
                <span className="absolute top-1 right-1 size-2.5 rounded-full border-2 border-[#fbf3e6] bg-[#e08c8c] sm:right-1.5">
                  <span className="sr-only">, something new</span>
                </span>
              )}
            </button>
          ))}
        </div>
        <button type="button" onClick={journal.close} aria-label="Close journal" className="mb-1.5 grid size-9 shrink-0 place-items-center rounded-full bg-white/25 text-parchment transition-colors hover:bg-white/40">
          <CloseIcon />
        </button>
      </header>
      <div
        id="journal-pages"
        role="tabpanel"
        aria-labelledby={`journal-tab-${section}`}
        className="relative min-h-0 flex-1 overflow-hidden rounded-2xl bg-[#fbf3e6] shadow-[inset_0_0_40px_rgb(214_182_146/0.35),0_2px_0_#e9d5ba,0_4px_0_#f8ecdd] sm:before:pointer-events-none sm:before:absolute sm:before:inset-y-0 sm:before:left-1/2 sm:before:z-10 sm:before:w-14 sm:before:-translate-x-1/2 sm:before:bg-[linear-gradient(90deg,transparent,rgb(160_122_88/0.13)_46%,rgb(160_122_88/0.26)_50%,rgb(160_122_88/0.13)_54%,transparent)]"
      >
        <div key={section} className="h-full animate-page">
          {section === "journey" ? <JourneyView subject={subject} decorations={decorations} islandName={islandName} /> : <CategoryView subject={subject} category={section} />}
        </div>
      </div>
    </div>
  );
}
