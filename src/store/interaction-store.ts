import { create } from "zustand";
import { createActionRegistry, discover, inspect } from "@/game/interaction/actions";
import { createInteractionSystem, type InteractionState, NO_INTERACTION } from "@/game/interaction/system";
import { isDiscovered } from "@/game/world/discoveries";
import { minuteOfDayAt, phaseAt } from "@/game/time/clock";
import { selectWorld, useWorldStore } from "./world-store";

/** Written only by the interaction system. Components read it, and act through `interaction`. */
export const useInteractionStore = create<InteractionState>(() => NO_INTERACTION);

/** New actions are added here. See "Interaction" in ARCHITECTURE.md. */
export const actions = createActionRegistry([inspect, discover]);

const currentWorld = () => selectWorld(useWorldStore.getState());

let recordDiscovery: (objectId: string) => void = () => {};
/** Tells the running game session about discoveries. Returns a function that stops it. */
export function onDiscovery(record: (objectId: string) => void): () => void {
  recordDiscovery = record;
  return () => {
    if (recordDiscovery === record) recordDiscovery = () => {};
  };
}

let greetCreature: (creatureId: string, viewer: { x: number; z: number }) => void = () => {};
/** Tells the running game session when the player turns to a creature. Returns a function that stops it. */
export function onMeeting(greet: typeof greetCreature): () => void {
  greetCreature = greet;
  return () => {
    if (greetCreature === greet) greetCreature = () => {};
  };
}
/** The player turns to a creature, looking from `viewer`. */
export const meetCreature: typeof greetCreature = (creatureId, viewer) => greetCreature(creatureId, viewer);

export const interaction = createInteractionSystem({
  actions,
  isNight: () => phaseAt(minuteOfDayAt(currentWorld()?.tick ?? 0)) === "night",
  isDiscovered: (id) => isDiscovered(currentWorld()?.discoveries ?? [], id),
  onDiscover: (id) => recordDiscovery(id),
  plantOf: (id) => currentWorld()?.plants.find((plant) => plant.id === id),
  creatureOf: (id) => currentWorld()?.creatures.find((creature) => creature.id === id),
  output: (state) => useInteractionStore.setState(state),
});
