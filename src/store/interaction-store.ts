import { create } from "zustand";
import { harvestOf } from "@/game/gathering/gathering";
import { giftsFor, thanksFor } from "@/game/friendship/gifts";
import { collect, createActionRegistry, discover, gather, give, inspect, putAway, talk } from "@/game/interaction/actions";
import { createInteractionSystem, type InteractionState, NO_INTERACTION, type Note } from "@/game/interaction/system";
import { type ItemId, itemOf } from "@/game/items/items";
import { isDiscovered } from "@/game/discovery/discoveries";
import { countSecrets } from "@/game/terrain/moonrest";
import { minuteOfDayAt, phaseAt } from "@/game/time/clock";
import { conversation } from "./conversation-store";
import { satchel } from "./satchel-store";
import { worldActions } from "./world-actions";
import { selectWorld, useWorldStore } from "./world-store";

/** Written only by the interaction system. Components read it, and act through `interaction`. */
export const useInteractionStore = create<InteractionState>(() => NO_INTERACTION);

/** New actions are added here. See "Interaction" in ARCHITECTURE.md. */
export const actions = createActionRegistry([inspect, discover, collect, gather, putAway, give, talk]);

const currentWorld = () => selectWorld(useWorldStore.getState());

/** The player turns to a creature, looking from `viewer`. */
export const meetCreature = (creatureId: string, viewer: { x: number; z: number }) => worldActions()?.meet(creatureId, viewer);

/** The player is talking to a creature, which stops to listen. */
export const talkToCreature = (creatureId: string, viewer: { x: number; z: number }) => worldActions()?.talkTo(creatureId, viewer);

/** Passes on what an action asks for, and puts the answer into words. */
function carryOut(request: "gather" | "put-away" | "give" | "talk", objectId: string, note: string, choice?: ItemId): Note | null {
  if (request === "talk") {
    conversation.begin(objectId);
    return null;
  }
  const world = worldActions();
  if (request === "give") {
    const creature = currentWorld()?.creatures.find(({ id }) => id === objectId);
    const result = choice && world?.give(objectId, choice);
    return result && result.ok && creature ? { text: thanksFor(creature, result.reaction), tone: "gift" } : { text: "Not just now. Perhaps a little later.", tone: "plain" };
  }
  if (request === "gather") {
    const result = world?.gather(objectId);
    if (result?.ok) return { text: note, tone: "gathered", items: result.items };
    return { text: result?.reason === "full" ? "Your satchel is full, so you leave everything where it is." : "There is nothing to take just now.", tone: "plain" };
  }
  const result = world?.putAway(objectId);
  if (result?.ok) satchel.tell(`${itemOf(result.item).name} is back in your satchel`);
  return { text: result?.ok ? "Back in your satchel." : result?.reason === "full" ? "Your satchel is full, so it stays where it is." : "It is no longer here.", tone: "plain" };
}

export const interaction = createInteractionSystem({
  actions,
  isNight: () => phaseAt(minuteOfDayAt(currentWorld()?.tick ?? 0)) === "night",
  isDiscovered: (id) => isDiscovered(currentWorld()?.discoveries ?? [], id),
  countSecrets: () => countSecrets(currentWorld()?.discoveries ?? []),
  onDiscover: (id) => worldActions()?.report({ type: "secret-found", objectId: id }),
  onLook: (id) => worldActions()?.report({ type: "looked", objectId: id }),
  onObserve: (id) => worldActions()?.report({ type: "inspected", objectId: id }),
  onRequest: carryOut,
  plantOf: (id) => currentWorld()?.plants.find((plant) => plant.id === id),
  creatureOf: (id) => currentWorld()?.creatures.find((creature) => creature.id === id),
  harvestOf: (id) => {
    const world = currentWorld();
    return world && harvestOf(world, id);
  },
  giftsOf: (id) => {
    const world = currentWorld();
    const creature = world?.creatures.find((other) => other.id === id);
    return world && creature ? giftsFor(creature, world.bonds, world.inventory, world.tick) : [];
  },
  output: (state) => {
    useInteractionStore.setState(state);
    conversation.follow(state.selected?.id ?? null);
  },
});

// Things grow back and plants change while the player is looking at them.
useWorldStore.subscribe(() => interaction.refresh());
