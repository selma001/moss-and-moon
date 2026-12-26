import { lazy, Suspense, useEffect, useRef } from "react";
import { type CoverId } from "@/game/discovery/milestones";
import { journal, useJournalStore } from "@/store/journal-store";
import { selectWorld, useWorldStore } from "@/store/world-store";

const openBook = () => import("./book");
/** The pages and their drawings are only loaded when the journal is wanted. */
const Book = lazy(openBook);
export const prepareJournal = () => void openBook();

const COVER_STYLES: Record<CoverId, string> = {
  moss: "bg-[#6f9377] [--spine:#587a61]",
  meadow: "bg-[#c08f86] [--spine:#a5746c]",
  rosy: "bg-[#c97f8a] [--spine:#a9616d]",
  moonlit: "bg-[#8f80b8] [--spine:#74669c]",
  starlit: "bg-[#5f79a6] [--spine:#48608a]",
};

/** The journal, as a book on the table. The island carries on behind it. */
export function Journal() {
  const dialog = useRef<HTMLDialogElement>(null);
  const isOpen = useJournalStore((state) => state.isOpen);
  const cover = useWorldStore((state) => selectWorld(state)?.journal.cover ?? "moss");

  useEffect(() => {
    const element = dialog.current;
    if (!element || element.open === isOpen) return;
    if (isOpen) element.showModal();
    else element.close();
  }, [isOpen]);
  // Leaving the game closes the book.
  useEffect(() => journal.close, []);

  return (
    <dialog
      ref={dialog}
      aria-label="Journal"
      // Escape is noticed at once. The browser reports the closing itself a moment later, and whatever
      // the player found in between would count as read.
      onCancel={journal.close}
      onClose={journal.close}
      // A click on the dialog element itself can only land on the backdrop.
      onClick={(event) => event.target === event.currentTarget && journal.close()}
      className={`m-auto h-[min(44rem,calc(100dvh-1.5rem))] w-[min(66rem,calc(100vw-1.5rem))] max-w-none overflow-hidden rounded-[1.75rem] p-0 text-forest shadow-soft open:animate-settle max-sm:m-0 max-sm:h-dvh max-sm:max-h-none max-sm:w-full max-sm:rounded-none ${COVER_STYLES[cover]}`}
    >
      {isOpen && (
        <Suspense fallback={<p className="grid h-full place-items-center font-display text-xl text-parchment">Opening the journal…</p>}>
          <Book />
        </Suspense>
      )}
    </dialog>
  );
}
