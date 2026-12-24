import { useEffect, useRef, useState } from "react";
import { CloseIcon } from "@/components/ui/icons";
import { RECIPES } from "@/game/crafting/recipes";
import { satchel, useSatchelStore } from "@/store/satchel-store";
import { selectWorld, useWorldStore } from "@/store/world-store";
import { CraftingView } from "./crafting-view";
import { ThingsView } from "./things-view";

const VIEWS = [["things", "Satchel"], ["crafting", "Crafting"]] as const;

/** Leaves along the top edge. */
function Sprig() {
  return (
    <svg viewBox="0 0 180 60" className="pointer-events-none absolute top-0 right-16 w-44 opacity-60 max-sm:hidden" aria-hidden="true">
      <path d="M0 0c30 22 90 34 160 18" stroke="#8fae88" strokeWidth="2" fill="none" />
      {[[28, 15, 150], [50, 23, 25], [74, 28, 160], [98, 29, 20], [122, 27, 165], [144, 22, 30]].map(([x, y, turn], i) => (
        <path key={x} d="M0 0c-6-5-7-12-2-19 6 4 7 12 2 19Z" fill={i % 2 ? "#a8c69f" : "#bcd4a4"} transform={`translate(${x} ${y}) rotate(${turn})`} />
      ))}
      {[[62, 34], [110, 38], [164, 18]].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="4.5" fill="#e8afaf" />
      ))}
    </svg>
  );
}

function Contents() {
  const view = useSatchelStore((state) => state.view);
  const inventory = useWorldStore((state) => selectWorld(state)?.inventory);
  const discoveries = useWorldStore((state) => selectWorld(state)?.discoveries);
  const journal = useWorldStore((state) => selectWorld(state)?.journal);
  const [recipe, setRecipe] = useState(RECIPES[0]!.id);
  if (!inventory || !discoveries || !journal) return null;

  return (
    <div className="relative flex h-full flex-col">
      <Sprig />
      <header className="relative flex shrink-0 items-center gap-3 px-5 pt-5 pb-3 sm:px-7 sm:pt-6 short:pt-3 short:pb-2">
        <h2 id="satchel-title" className="sr-only">
          Satchel and crafting
        </h2>
        <div role="tablist" aria-labelledby="satchel-title" className="flex gap-1 rounded-full bg-parchment-deep p-1">
          {VIEWS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={view === id}
              onClick={() => satchel.show(id)}
              className="rounded-full px-5 py-1.5 font-display text-lg font-bold transition-colors aria-selected:bg-parchment aria-selected:shadow-sm"
            >
              {label}
            </button>
          ))}
        </div>
        <button type="button" onClick={satchel.close} aria-label="Close satchel" className="ml-auto grid size-10 shrink-0 place-items-center rounded-full bg-parchment-deep transition-colors hover:bg-cream">
          <CloseIcon />
        </button>
      </header>
      {view === "things" ? (
        <ThingsView
          inventory={inventory}
          onShowRecipe={(id) => {
            setRecipe(id);
            satchel.show("crafting");
          }}
        />
      ) : (
        <CraftingView inventory={inventory} discoveries={discoveries} journal={journal} chosen={recipe} onChoose={setRecipe} />
      )}
    </div>
  );
}

/** What the player carries, and what can be made from it. The island carries on behind it. */
export function Satchel() {
  const dialog = useRef<HTMLDialogElement>(null);
  const isOpen = useSatchelStore((state) => state.isOpen);

  useEffect(() => {
    const element = dialog.current;
    if (!element || element.open === isOpen) return;
    if (isOpen) element.showModal();
    else element.close();
  }, [isOpen]);
  // Leaving the game leaves the satchel closed.
  useEffect(() => satchel.close, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="satchel-title"
      onClose={satchel.close}
      // A click on the dialog element itself can only land on the backdrop.
      onClick={(event) => event.target === event.currentTarget && satchel.close()}
      className="m-auto h-[min(38rem,calc(100dvh-2rem))] w-[min(54rem,calc(100vw-2rem))] max-w-none overflow-hidden rounded-[2rem] bg-parchment p-0 text-forest shadow-soft open:animate-settle max-sm:mb-0 max-sm:h-[88dvh] max-sm:w-full max-sm:rounded-b-none"
    >
      {isOpen && <Contents />}
    </dialog>
  );
}
