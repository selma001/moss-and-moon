import { useEffect, useState } from "react";
import { formatDuration } from "@/game/time/clock";
import { type Arrival, useWorldStore } from "@/store/world-store";

const VISIBLE_MS = 9000;
/** Shorter absences, such as a page reload, are not worth a greeting. */
const NOTABLE_TICKS = 30;

function describe(arrival: Arrival, islandName: string): string | undefined {
  switch (arrival.kind) {
    case "new":
      return `This is ${islandName}. Something small has started to grow here.`;
    case "returned":
      return arrival.ticksAway >= NOTABLE_TICKS
        ? `Welcome back. ${formatDuration(arrival.ticksAway)} went by on ${islandName}.`
        : undefined;
    case "restored-backup":
      return `Your latest save was damaged, so ${islandName} was restored from the one before it.`;
    case "replaced-damaged":
      return `Your save couldn’t be read. It has been set aside, and ${islandName} is a new island.`;
  }
}

function Note({ text }: { text: string }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <p
      role="status"
      className={`max-w-md animate-settle rounded-3xl bg-parchment px-6 py-3.5 text-center font-display text-lg leading-snug shadow-soft transition-opacity duration-700 ${visible ? "" : "opacity-0"}`}
    >
      {text}
    </p>
  );
}

export function ArrivalNote() {
  const text = useWorldStore(({ session }) =>
    session.phase === "ready" ? describe(session.arrival, session.world.islandName) : undefined,
  );
  return text ? <Note key={text} text={text} /> : null;
}
