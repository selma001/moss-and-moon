import type { Creature } from "@/game/creatures/creature";
import type { Harvest } from "@/game/gathering/gathering";
import type { ItemCount, ItemId } from "@/game/items/items";
import type { Plant } from "@/game/plants/plants";
import type { ActionContext, ActionId, ActionOutcome, ActionRegistry } from "./actions";
import type { WorldObject } from "./objects";

export interface Note {
  text: string;
  tone: "plain" | "discovery" | "gathered" | "gift";
  /** What went into the satchel. */
  items?: readonly ItemCount[];
}

export interface OfferedAction {
  id: ActionId;
  label: string;
  /** Items to pick one from. Without this the action needs nothing else. */
  choices?: readonly ItemId[];
}

/** What the views show. Replaced as a whole on every change, never edited. */
export interface InteractionState {
  hovered: WorldObject | null;
  selected: WorldObject | null;
  /** What can be done with the selected object right now. */
  actions: readonly OfferedAction[];
  note: Note | null;
}

export const NO_INTERACTION: InteractionState = { hovered: null, selected: null, actions: [], note: null };

export type ActionResult =
  | { ok: true }
  | { ok: false; reason: "nothing-selected" | "unknown-action" | "not-offered" | "unavailable" | "needs-choice" };

export interface InteractionSystem {
  /** Adds objects to the world. Returns a function that takes them away again. */
  register(objects: readonly WorldObject[]): () => void;
  hover(id: string | null): void;
  select(id: string | null): void;
  /** Runs an action on the selected object, after checking that it is allowed. */
  perform(action: ActionId, choice?: ItemId): ActionResult;
  /** Checks again what can be done with the selected object. Call it when the world has changed. */
  refresh(): void;
}

export interface InteractionOptions {
  actions: ActionRegistry;
  isNight: () => boolean;
  /** Discoveries belong to the world, which keeps and saves them. */
  isDiscovered: (objectId: string) => boolean;
  onDiscover: (objectId: string) => void;
  /** The player turned to an object. */
  onLook?: ((objectId: string) => void) | undefined;
  /** The player had a closer look at an object. */
  onObserve?: ((objectId: string) => void) | undefined;
  /** Hands a request to the world and returns what to tell the player, or null when there is nothing to say. */
  onRequest?: ((request: NonNullable<ActionOutcome["requests"]>, objectId: string, note: string, choice?: ItemId) => Note | null) | undefined;
  /** The living plant behind an object, if it is one. */
  plantOf?: ((objectId: string) => Plant | undefined) | undefined;
  /** The creature behind an object, if it is one. */
  creatureOf?: ((objectId: string) => Creature | undefined) | undefined;
  /** What an object has to give, if anything. */
  harvestOf?: ((objectId: string) => Harvest | undefined) | undefined;
  /** What a creature would take from the player, if anything. */
  giftsOf?: ((objectId: string) => readonly ItemId[]) | undefined;
  /** Receives every new state. */
  output: (state: InteractionState) => void;
}

/** Owns what is hovered and selected. Everything that happens to an object goes through here. */
export function createInteractionSystem({ actions, isNight, isDiscovered, onDiscover, onLook, onObserve, onRequest, plantOf, creatureOf, harvestOf, giftsOf, output }: InteractionOptions): InteractionSystem {
  const objects = new Map<string, WorldObject>();
  let state = NO_INTERACTION;

  const publish = (change: Partial<InteractionState>) => {
    state = { ...state, ...change };
    output(state);
  };
  const contextOf = (object: WorldObject): ActionContext => ({ object, isNight: isNight(), isDiscovered: isDiscovered(object.id), plant: plantOf?.(object.id), creature: creatureOf?.(object.id), harvest: harvestOf?.(object.id), gifts: giftsOf?.(object.id) });
  const offeredFor = (object: WorldObject): OfferedAction[] => {
    const context = contextOf(object);
    return object.kind.actions.flatMap((id) => {
      const action = actions.get(id);
      return action?.isAvailable(context) ? [{ id, label: action.label, ...(action.choices && { choices: action.choices(context) }) }] : [];
    });
  };
  const summaryOf = (offered: readonly OfferedAction[]) => offered.map(({ id, choices = [] }) => [id, ...choices].join(" ")).join();
  const knownSecret = ({ id, kind }: WorldObject): Note | null =>
    isDiscovered(id) && kind.secret ? { text: kind.secret, tone: "discovery" } : null;

  return {
    register(added) {
      const ids = new Set<string>();
      for (const { id, kind } of added) {
        if (objects.has(id) || ids.has(id)) throw new Error(`Object "${id}" is already registered`);
        const unknown = kind.actions.find((action) => !actions.get(action));
        if (unknown) throw new Error(`Object "${id}" uses the unknown action "${unknown}"`);
        ids.add(id);
      }
      added.forEach((object) => objects.set(object.id, object));
      return () => {
        ids.forEach((id) => objects.delete(id));
        if (state.hovered && ids.has(state.hovered.id)) publish({ hovered: null });
        if (state.selected && ids.has(state.selected.id)) publish({ selected: null, actions: [], note: null });
      };
    },

    hover(id) {
      const hovered = (id !== null && objects.get(id)) || null;
      if (hovered !== state.hovered) publish({ hovered });
    },

    select(id) {
      const selected = (id !== null && objects.get(id)) || null;
      if (selected === state.selected) return;
      publish({ selected, actions: selected ? offeredFor(selected) : [], note: selected && knownSecret(selected) });
      if (selected) onLook?.(selected.id);
    },

    perform(id, choice) {
      const object = state.selected;
      if (!object) return { ok: false, reason: "nothing-selected" };
      const action = actions.get(id);
      if (!action) return { ok: false, reason: "unknown-action" };
      if (!object.kind.actions.includes(id)) return { ok: false, reason: "not-offered" };
      const context = contextOf(object);
      if (!action.isAvailable(context)) return { ok: false, reason: "unavailable" };
      if (action.choices && (choice === undefined || !action.choices(context).includes(choice))) return { ok: false, reason: "needs-choice" };

      const { note, discovers, observes, requests } = action.perform(context);
      if (discovers) onDiscover(object.id);
      if (observes) onObserve?.(object.id);
      const answer: Note | null = requests && onRequest ? onRequest(requests, object.id, note, choice) : { text: note, tone: discovers ? "discovery" : "plain" };
      // Something that was put away is no longer there to be described.
      if (state.selected === object) publish({ actions: offeredFor(object), note: answer });
      return { ok: true };
    },

    refresh() {
      if (!state.selected) return;
      const offered = offeredFor(state.selected);
      if (summaryOf(offered) !== summaryOf(state.actions)) publish({ actions: offered });
    },
  };
}
