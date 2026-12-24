import { useRef } from "react";
import { HomeIcon, LeafIcon, PhaseIcon } from "@/components/ui/icons";
import { seasonAt } from "@/game/environment/seasons";
import { formatTime, readClock } from "@/game/time/clock";
import { selectWorld, useWorldStore } from "@/store/world-store";
import { ArrivalNote } from "./arrival-note";
import { InspectionPanel } from "./inspection-panel";
import { SettingsPanel } from "./settings-panel";

export function Hud({ onStartOver, onResetView }: { onStartOver: () => Promise<void>; onResetView: () => void }) {
  const settings = useRef<HTMLDialogElement>(null);
  const islandName = useWorldStore((state) => selectWorld(state)?.islandName);
  const clock = readClock(useWorldStore((state) => selectWorld(state)?.tick ?? 0));
  const weather = useWorldStore((state) => selectWorld(state)?.weather.kind);
  const season = useWorldStore((state) => seasonAt(selectWorld(state)?.tick ?? 0));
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
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onResetView}
            className="grid size-12 place-items-center rounded-full bg-parchment shadow-soft transition-transform duration-200 hover:-translate-y-0.5"
            aria-label="Reset view"
            title="Reset view"
          >
            <HomeIcon />
          </button>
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
      </header>

      <div className="pointer-events-none! flex flex-col items-center gap-3 sm:flex-row sm:items-end">
        <div className="flex flex-1 flex-col items-center gap-2">
          {unsaved && (
            <p role="alert" className="rounded-2xl bg-petal px-4 py-2 text-center text-sm font-bold">
              Your island isn’t being saved. Check that this browser allows site storage.
            </p>
          )}
          <ArrivalNote />
        </div>
        <InspectionPanel />
      </div>

      <SettingsPanel dialogRef={settings} onStartOver={onStartOver} />
    </div>
  );
}
