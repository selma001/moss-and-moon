import { useEffect } from "react";
import { ItemArt } from "@/components/ui/item-art";
import { TurnIcon } from "@/components/ui/icons";
import { countOf } from "@/game/items/inventory";
import { itemOf } from "@/game/items/items";
import type { DecorationId } from "@/game/placement/decorations";
import type { Refusal } from "@/game/placement/placement";
import { TURN_STEP } from "@/game/placement/planner";
import { planner, usePlacementStore } from "@/store/placement-store";
import { selectWorld, useWorldStore } from "@/store/world-store";

const REASONS: Record<Refusal, string> = {
  edge: "Too close to the edge",
  water: "It would stand in the water",
  building: "Too close to a building",
  path: "The footpath has to stay free",
  landing: "This bit of shore is best left free",
  obstacle: "Something is already standing here",
  plant: "A plant is growing here",
  decoration: "Too close to something you placed",
  slope: "The ground is too steep here",
  "blocks-way": "Nobody could get past",
  "too-many": "The island is full. Put something away first",
};

const NUDGE = 0.1;
const KEYS: Record<string, () => void> = {
  q: () => planner.rotate(TURN_STEP),
  e: () => planner.rotate(-TURN_STEP),
  w: () => planner.nudge(0, -NUDGE),
  s: () => planner.nudge(0, NUDGE),
  a: () => planner.nudge(-NUDGE, 0),
  d: () => planner.nudge(NUDGE, 0),
  Escape: () => planner.cancel(),
};

function Bar({ item }: { item: DecorationId }) {
  const reason = usePlacementStore(({ plan }) => (plan && !plan.verdict.ok ? plan.verdict.reason : null));
  const left = useWorldStore((state) => countOf(selectWorld(state)?.inventory ?? [], item));

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector("dialog[open]")) return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      // Enter on a button presses that button.
      if (key === "Enter" && !(event.target instanceof HTMLButtonElement)) return void planner.confirm();
      KEYS[key]?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const round = "grid size-11 shrink-0 place-items-center rounded-full bg-parchment-deep transition-colors hover:bg-cream";
  return (
    <section aria-label={`Placing: ${itemOf(item).name}`} className="pointer-events-auto flex w-full max-w-xl animate-settle flex-wrap items-center justify-center gap-x-4 gap-y-3 rounded-[2rem] bg-parchment p-4 shadow-soft short:p-2.5">
      <div className="flex min-w-52 flex-1 items-center gap-3">
        <span className="grid size-13 shrink-0 place-items-center rounded-2xl bg-parchment-deep/60">
          <ItemArt item={item} className="size-11" />
        </span>
        <div className="leading-tight">
          <h2 className="font-display text-lg font-bold">
            {itemOf(item).name}
            {left > 1 && <span className="ml-1.5 text-sm text-forest-soft">{left} left</span>}
          </h2>
          <p role="status" className={`text-sm ${reason ? "font-bold text-[#9c4a4a]" : "text-forest-soft"}`}>
            {reason ? REASONS[reason] : "Choose a spot, then place it"}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => planner.rotate(TURN_STEP)} aria-label="Turn left" title="Turn left (Q)" className={round}>
          <TurnIcon />
        </button>
        <button type="button" onClick={() => planner.rotate(-TURN_STEP)} aria-label="Turn right" title="Turn right (E)" className={round}>
          <TurnIcon isMirrored />
        </button>
        <button type="button" disabled={reason !== null} onClick={() => planner.confirm()} className="rounded-full bg-forest px-5 py-2.5 text-sm font-bold text-parchment transition-transform duration-200 enabled:hover:-translate-y-0.5 disabled:bg-parchment-deep disabled:text-forest-soft">
          Place
        </button>
        <button type="button" onClick={() => planner.cancel()} className="rounded-full px-3 py-2.5 text-sm font-bold underline-offset-4 hover:underline">
          Cancel
        </button>
      </div>
    </section>
  );
}

/** Shown while something is being placed. */
export function PlacementBar() {
  const item = usePlacementStore(({ plan }) => plan?.item);
  // Leaving the game leaves nothing half placed.
  useEffect(() => () => planner.cancel(), []);
  return item ? <Bar key={item} item={item} /> : null;
}
