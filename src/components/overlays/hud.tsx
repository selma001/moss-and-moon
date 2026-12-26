import { useEffect, useRef } from "react";
import { HomeIcon, MoonrestIcon, JournalIcon, LeafIcon, PhaseIcon, SatchelIcon } from "@/components/ui/icons";
import { countNew } from "@/game/discovery/pages";
import { seasonAt } from "@/game/environment/seasons";
import { formatTime, readClock } from "@/game/time/clock";
import { isBridgeOpen } from "@/game/terrain/moonrest";
import { selectWorld, useWorldStore } from "@/store/world-store";
import { journal } from "@/store/journal-store";
import { usePlacementStore } from "@/store/placement-store";
import { satchel } from "@/store/satchel-store";
import { ArrivalNote } from "./arrival-note";
import { Journal, prepareJournal } from "./journal/journal";
import { JournalNote } from "./journal/journal-note";
import { InspectionPanel } from "./inspection-panel";
import { NoticeCard } from "./notice-card";
import { PlacementBar } from "./placement-bar";
import { Satchel } from "./satchel/satchel";
import { SettingsPanel } from "./settings-panel";

/** Opens the satchel. It gives a little hop whenever something is put in. */
function SatchelButton() {
  const carried = useWorldStore((state) => selectWorld(state)?.inventory.reduce((sum, { count }) => sum + count, 0) ?? 0);
  const icon = useRef<HTMLSpanElement>(null);
  const before = useRef(carried);
  useEffect(() => {
    if (carried > before.current) icon.current?.animate([{ transform: "none" }, { transform: "translateY(-5px) rotate(-8deg) scale(1.12)" }, { transform: "none" }], { duration: 420, easing: "ease-out" });
    before.current = carried;
  }, [carried]);
  return (
    <button
      type="button"
      onClick={() => satchel.open()}
      className="grid size-12 place-items-center rounded-full bg-parchment shadow-soft transition-transform duration-200 hover:-translate-y-0.5"
      aria-label="Satchel"
      title="Satchel"
    >
      <span ref={icon}>
        <SatchelIcon />
      </span>
    </button>
  );
}

/** Opens the journal. A small mark shows that something has been written since it was last read. */
function JournalButton() {
  const added = useWorldStore((state) => {
    const world = selectWorld(state);
    return world ? countNew(world) : 0;
  });
  return (
    <button
      type="button"
      onClick={() => journal.open()}
      onPointerEnter={prepareJournal}
      onFocus={prepareJournal}
      className="relative grid size-12 place-items-center rounded-full bg-parchment shadow-soft transition-transform duration-200 hover:-translate-y-0.5"
      aria-label={added > 0 ? `Journal, ${added} new` : "Journal"}
      title="Journal"
    >
      <JournalIcon />
      {added > 0 && <span className="absolute -top-0.5 -right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-[#b9605f] px-1 text-xs font-bold text-white tabular-nums">{added}</span>}
    </button>
  );
}

export function Hud({ onStartOver, onResetView, onVisitMoonrest }: { onStartOver: () => Promise<void>; onResetView: () => void; onVisitMoonrest: () => void }) {
  const settings = useRef<HTMLDialogElement>(null);
  const islandName = useWorldStore((state) => selectWorld(state)?.islandName);
  const clock = readClock(useWorldStore((state) => selectWorld(state)?.tick ?? 0));
  const weather = useWorldStore((state) => selectWorld(state)?.weather.kind);
  const season = useWorldStore((state) => seasonAt(selectWorld(state)?.tick ?? 0));
  const isOpen = useWorldStore((state) => isBridgeOpen(selectWorld(state)?.discoveries ?? []));
  const isPlacing = usePlacementStore(({ plan }) => plan !== null);
  const unsaved = useWorldStore((state) => state.persistence.kind === "failed" || state.persistence.kind === "unavailable");

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-4 sm:p-6 *:pointer-events-auto">
      <header className="pointer-events-none! flex items-start justify-between gap-3 *:pointer-events-auto">
        <div className="flex items-center gap-3 rounded-3xl bg-parchment py-2.5 pr-5 pl-3.5 shadow-soft">
          <PhaseIcon phase={clock.phase} />
          <div className="leading-tight">
            <h1 className="font-display text-lg font-bold">{islandName}</h1>
            <p className="text-sm text-forest-soft tabular-nums">
              Day {clock.day}, {formatTime(clock.minuteOfDay)}
            </p>
            {weather && (
              <p className="text-sm text-forest-soft first-letter:uppercase">
                {season}, {weather === "sunny" && clock.phase === "night" ? "clear" : weather}
              </p>
            )}
          </div>
        </div>
        <div className="relative shrink-0">
          <div className="flex gap-2 max-[27rem]:grid max-[27rem]:grid-cols-2">
            <JournalButton />
            <SatchelButton />
            <button
              type="button"
              onClick={onResetView}
              className="grid size-12 place-items-center rounded-full bg-parchment shadow-soft transition-transform duration-200 hover:-translate-y-0.5"
              aria-label="Reset view"
              title="Reset view"
            >
              <HomeIcon />
            </button>
            {isOpen && (
              <button
                type="button"
                onClick={onVisitMoonrest}
                className="grid size-12 animate-settle place-items-center rounded-full bg-parchment shadow-soft transition-transform duration-200 hover:-translate-y-0.5"
                aria-label="Go to Moonrest"
                title="Go to Moonrest"
              >
                <MoonrestIcon />
              </button>
            )}
            <button
              type="button"
              onClick={() => settings.current?.showModal()}
              className="grid size-12 place-items-center rounded-full bg-parchment shadow-soft transition-transform duration-200 hover:rotate-12"
              aria-label="Settings"
              title="Settings"
            >
              <LeafIcon />
            </button>
          </div>
          <JournalNote />
        </div>
      </header>

      <div className="pointer-events-none! flex flex-col items-center gap-3 sm:flex-row sm:items-end">
        <div className="flex flex-1 flex-col items-center gap-2">
          {unsaved && (
            <p role="alert" className="rounded-2xl bg-petal px-4 py-2 text-center text-sm font-bold">
              Your island isn’t being saved. Check that this browser allows site storage.
            </p>
          )}
          <NoticeCard />
          <PlacementBar />
          {!isPlacing && <ArrivalNote />}
        </div>
        <InspectionPanel />
      </div>

      <Satchel />
      <Journal />
      <SettingsPanel dialogRef={settings} onStartOver={onStartOver} />
    </div>
  );
}
