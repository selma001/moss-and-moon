import { useEffect, useState } from "react";
import { Conversation, Farewell } from "@/components/overlays/conversation";
import { Hearts } from "@/components/ui/hearts";
import { CategoryIcon, CloseIcon } from "@/components/ui/icons";
import { ItemArt } from "@/components/ui/item-art";
import { harvestOf } from "@/game/gathering/gathering";
import { bondWith, CLOSENESS, heartsOf } from "@/game/friendship/bonds";
import { type ItemId, itemOf } from "@/game/items/items";
import { formatDuration } from "@/game/time/clock";
import { energyAt } from "@/game/creatures/creature";
import { describeActivity } from "@/game/interaction/creatures";
import { CATEGORIES } from "@/game/interaction/kinds";
import { moistureOf } from "@/game/plants/plants";
import { selectWorld, useWorldStore } from "@/store/world-store";
import type { OfferedAction } from "@/game/interaction/system";
import { conversation, useConversationStore } from "@/store/conversation-store";
import { interaction, useInteractionStore } from "@/store/interaction-store";

const STAGE_LABELS = { seed: "Seed", sprout: "Sprout", young: "Young plant", mature: "Fully grown", flowering: "In flower" } as const;
const MOISTURE_LABELS = { dry: "Dry soil", drying: "Soil getting dry", watered: "Well watered" } as const;

/** How a living plant is doing. Follows the simulation, but renders only when a label changes. */
function PlantStatus({ id }: { id: string }) {
  const find = (state: ReturnType<typeof useWorldStore.getState>) => selectWorld(state)?.plants.find((plant) => plant.id === id);
  const stage = useWorldStore((state) => find(state)?.stage);
  const moisture = useWorldStore((state) => {
    const plant = find(state);
    return plant && moistureOf(plant);
  });
  if (!stage || !moisture) return null;
  return (
    <ul aria-label="Condition" className="mt-3 flex flex-wrap gap-1.5 text-sm font-bold short:mt-2">
      <li className="rounded-full bg-sage/45 px-3 py-0.5">{STAGE_LABELS[stage]}</li>
      <li className={`rounded-full px-3 py-0.5 ${moisture === "watered" ? "bg-moonlight/25" : "bg-cream/70"}`}>{MOISTURE_LABELS[moisture]}</li>
    </ul>
  );
}

/** What a creature is up to. Follows the simulation, but renders only when the words change. */
function CreatureStatus({ id }: { id: string }) {
  const activity = useWorldStore((state) => {
    const creatures = selectWorld(state)?.creatures;
    const creature = creatures?.find((other) => other.id === id);
    return creature && describeActivity(creature, creatures!);
  });
  const energy = useWorldStore((state) => {
    const world = selectWorld(state);
    const creature = world?.creatures.find((other) => other.id === id);
    if (!world || !creature) return undefined;
    const level = energyAt(creature, world.tick);
    return level > 0.65 ? "Full of energy" : level > 0.3 ? "Content" : "Getting tired";
  });
  const hearts = useWorldStore((state) => {
    const bond = bondWith(selectWorld(state)?.bonds ?? [], id);
    return bond && heartsOf(bond);
  });
  if (!activity) return null;
  return (
    <>
      {hearts !== undefined && (
        <p className="mt-2 flex items-center gap-2 text-sm text-forest-soft">
          <Hearts count={hearts} />
          {CLOSENESS[hearts]!.label}
        </p>
      )}
      <ul aria-label="Right now" className="mt-3 flex flex-wrap gap-1.5 text-sm font-bold short:mt-2">
        <li className="rounded-full bg-sage/45 px-3 py-0.5">{activity}</li>
        <li className="rounded-full bg-cream/70 px-3 py-0.5">{energy}</li>
      </ul>
    </>
  );
}

/** Something was gathered here not long ago. The time is told in halves of an hour, so this rarely renders. */
function RegrowthStatus({ id }: { id: string }) {
  const text = useWorldStore((state) => {
    const world = selectWorld(state);
    const harvest = world && harvestOf(world, id);
    return harvest?.status === "regrowing" ? `${harvest.resource.waiting} About ${formatDuration(Math.ceil(harvest.ticksLeft / 30) * 30).replace("hour", "island hour").replace("minute", "island minute")} to go.` : null;
  });
  return text && <p className="mt-3 text-sm leading-snug text-forest-soft short:mt-2">{text}</p>;
}

/** The satchel, as far as this action is concerned: the player picks one thing from it. */
function Choices({ action, onDone }: { action: OfferedAction; onDone: () => void }) {
  return (
    <div role="group" aria-label={action.label} className="mt-3 animate-settle rounded-2xl bg-parchment-deep/60 p-3 short:mt-2 short:p-2">
      <p className="text-sm font-bold">What would you like to give?</p>
      <ul className="mt-1.5 grid max-h-36 grid-cols-4 gap-1.5 overflow-y-auto">
        {action.choices!.map((item: ItemId) => (
          <li key={item}>
            <button
              type="button"
              aria-label={itemOf(item).name}
              title={itemOf(item).name}
              onClick={() => {
                interaction.perform(action.id, item);
                onDone();
              }}
              className="grid aspect-square w-full place-items-center rounded-xl bg-parchment transition-transform duration-200 hover:-translate-y-0.5"
            >
              <ItemArt item={item} className="size-11 short:size-9" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

const close = () => interaction.select(null);

/** What the player has selected: what it is, and what can be done with it. */
export function InspectionPanel() {
  const { selected, actions, note } = useInteractionStore();
  const isTalking = useConversationStore(({ creature }) => creature !== null && creature === selected?.id);
  const isOpen = selected !== null;
  /** The action whose choices are laid out, and on whom. */
  const [choosing, setChoosing] = useState<{ object: string; action: string } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      // Escape belongs to an open dialog first.
      if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
      // The first Escape ends a conversation, the next one closes the card.
      if (useConversationStore.getState().creature !== null) conversation.goodbye();
      else close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen]);

  if (!selected) return null;
  const { name, category, label, description } = selected.kind;
  const choice = choosing?.object === selected.id ? actions.find(({ id, choices }) => id === choosing.action && choices) : undefined;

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
          <p className="text-sm text-forest-soft">{label ?? CATEGORIES[category]}</p>
          <h2 className="font-display text-xl font-bold">{name}</h2>
        </div>
        <button type="button" onClick={close} aria-label="Close" className="-mt-1 -mr-1 grid size-9 shrink-0 place-items-center rounded-full text-forest-soft transition-colors hover:bg-parchment-deep">
          <CloseIcon />
        </button>
      </div>

      {isTalking ? (
        <Conversation name={name} />
      ) : (
        <>
      <p className="mt-3 leading-snug short:mt-2">{description}</p>
      <PlantStatus id={selected.id} />
      <CreatureStatus id={selected.id} />
      <RegrowthStatus id={selected.id} />
      <Farewell />

      <div role="status">
        {note && (
          <p key={note.text} className={`mt-3 animate-settle rounded-2xl px-4 py-3 text-[0.95rem] leading-snug short:mt-2 short:py-2 short:text-sm ${note.tone === "discovery" ? "bg-dream" : note.tone === "gift" ? "bg-petal/35" : note.tone === "gathered" ? "bg-sage/40" : "bg-parchment-deep/60"}`}>
            {note.tone === "discovery" && <strong className="mb-0.5 block font-display">You discovered something</strong>}
            {note.text}
            {note.items && (
              <span className="mt-2 flex flex-wrap gap-2">
                {note.items.map(({ item, count }) => (
                  <span key={item} className="flex items-center gap-1.5 rounded-full bg-parchment py-0.5 pr-3 pl-1.5 text-sm font-bold">
                    <ItemArt item={item} className="size-7" />+{count} {itemOf(item).name}
                  </span>
                ))}
              </span>
            )}
          </p>
        )}
      </div>

      {choice && <Choices action={choice} onDone={() => setChoosing(null)} />}

      {actions.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2 short:mt-3">
          {actions.map(({ id, label, choices }, i) => (
            <button
              key={id}
              type="button"
              aria-expanded={choices ? choice?.id === id : undefined}
              onClick={() => (choices ? setChoosing(choice?.id === id ? null : { object: selected.id, action: id }) : interaction.perform(id))}
              className={`rounded-full px-5 py-2 text-sm short:py-1.5 font-bold transition-transform duration-200 hover:-translate-y-0.5 ${i === 0 ? "bg-forest text-parchment" : "bg-lavender"}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
        </>
      )}
    </section>
  );
}
