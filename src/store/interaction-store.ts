import { create } from "zustand";
import { createActionRegistry, discover, inspect } from "@/game/interaction/actions";
import { createInteractionSystem, type InteractionState, NO_INTERACTION } from "@/game/interaction/system";
import { minuteOfDayAt, phaseAt } from "@/game/time/clock";
import { selectWorld, useWorldStore } from "./world-store";

/** Written only by the interaction system. Components read it, and act through `interaction`. */
export const useInteractionStore = create<InteractionState>(() => NO_INTERACTION);

/** New actions are added here. See "Interaction" in ARCHITECTURE.md. */
export const actions = createActionRegistry([inspect, discover]);

export const interaction = createInteractionSystem({
  actions,
  isNight: () => phaseAt(minuteOfDayAt(selectWorld(useWorldStore.getState())?.tick ?? 0)) === "night",
  output: (state) => useInteractionStore.setState(state),
});
