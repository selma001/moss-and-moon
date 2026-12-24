import { useEffect } from "react";
import { CategoryIcon, CloseIcon } from "@/components/ui/icons";
import { CATEGORIES } from "@/game/interaction/kinds";
import { interaction, useInteractionStore } from "@/store/interaction-store";

const close = () => interaction.select(null);

/** What the player has selected: what it is, and what can be done with it. */
export function InspectionPanel() {
  const { selected, actions, note } = useInteractionStore();
  const isOpen = selected !== null;

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      // Escape belongs to an open dialog first.
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen]);

  if (!selected) return null;
  const { name, category, description } = selected.kind;

  return (
    <section
      key={selected.id}
      aria-label={name}
      className="pointer-events-auto max-h-[55dvh] w-full max-w-md animate-settle overflow-y-auto rounded-[2rem] bg-parchment p-5 shadow-soft sm:max-h-[calc(100dvh-8.5rem)] sm:w-80 sm:shrink-0 short:max-h-[calc(100dvh-7rem)] short:rounded-3xl short:p-4 short:text-sm short:sm:w-64"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-parchment-deep short:size-9">
          <CategoryIcon category={category} />
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="text-sm text-forest-soft">{CATEGORIES[category]}</p>
          <h2 className="font-display text-xl font-bold">{name}</h2>
        </div>
        <button type="button" onClick={close} aria-label="Close" className="-mt-1 -mr-1 grid size-9 shrink-0 place-items-center rounded-full text-forest-soft transition-colors hover:bg-parchment-deep">
          <CloseIcon />
        </button>
      </div>

      <p className="mt-3 leading-snug short:mt-2">{description}</p>

      <div role="status">
        {note && (
          <p key={note.text} className={`mt-3 animate-settle rounded-2xl px-4 py-3 text-[0.95rem] leading-snug short:mt-2 short:py-2 short:text-sm ${note.tone === "discovery" ? "bg-dream" : "bg-parchment-deep/60"}`}>
            {note.tone === "discovery" && <strong className="mb-0.5 block font-display">You discovered something</strong>}
            {note.text}
          </p>
        )}
      </div>

      {actions.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2 short:mt-3">
          {actions.map(({ id, label }, i) => (
            <button
              key={id}
              type="button"
              onClick={() => interaction.perform(id)}
              className={`rounded-full px-5 py-2 text-sm short:py-1.5 font-bold transition-transform duration-200 hover:-translate-y-0.5 ${i === 0 ? "bg-forest text-parchment" : "bg-lavender"}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
