import { create } from "zustand";
import { harvestOf } from "@/game/gathering/gathering";
import { collect, createActionRegistry, discover, gather, inspect, putAway } from "@/game/interaction/actions";
import { createInteractionSystem, type InteractionState, NO_INTERACTION, type Note } from "@/game/interaction/system";
import { itemOf } from "@/game/items/items";
import { isDiscovered } from "@/game/discovery/discoveries";
import { minuteOfDayAt, phaseAt } from "@/game/time/clock";
import { satchel } from "./satchel-store";
import { worldActions } from "./world-actions";
import { selectWorld, useWorldStore } from "./world-store";

/** Written only by the interaction system. Components read it, and act through `interaction`. */
export const useInteractionStore = create<InteractionState>(() => NO_INTERACTION);

/** New actions are added here. See "Interaction" in ARCHITECTURE.md. */
export const actions = createActionRegistry([inspect, discover, collect, gather, putAway]);

const currentWorld = () => selectWorld(useWorldStore.getState());

/** The player turns to a creature, looking from `viewer`. */
export const meetCreature = (creatureId: string, viewer: { x: number; z: number }) => worldActions()?.meet(creatureId, viewer);

/** Passes on what an action asks for, and puts the answer into words. */
function carryOut(request: "gather" | "put-away", objectId: string, note: string): Note {
  const world = worldActions();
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
  output: (state) => useInteractionStore.setState(state),
});

// Things grow back and plants change while the player is looking at them.
useWorldStore.subscribe(() => interaction.refresh());
