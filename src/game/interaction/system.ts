import type { ActionContext, ActionId, ActionRegistry } from "./actions";
import type { WorldObject } from "./objects";

export interface Note {
  text: string;
  tone: "plain" | "discovery";
}

/** What the views show. Replaced as a whole on every change, never edited. */
export interface InteractionState {
  hovered: WorldObject | null;
  selected: WorldObject | null;
  /** What can be done with the selected object right now. */
  actions: readonly { id: ActionId; label: string }[];
  note: Note | null;
}

export const NO_INTERACTION: InteractionState = { hovered: null, selected: null, actions: [], note: null };

export type ActionResult =
  | { ok: true }
  | { ok: false; reason: "nothing-selected" | "unknown-action" | "not-offered" | "unavailable" };

export interface InteractionSystem {
  /** Adds objects to the world. Returns a function that takes them away again. */
  register(objects: readonly WorldObject[]): () => void;
  hover(id: string | null): void;
  select(id: string | null): void;
  /** Runs an action on the selected object, after checking that it is allowed. */
  perform(action: ActionId): ActionResult;
}

export interface InteractionOptions {
  actions: ActionRegistry;
  isNight: () => boolean;
  /** Receives every new state. */
  output: (state: InteractionState) => void;
}

/** Owns what is hovered, selected and discovered. Everything that happens to an object goes through here. */
export function createInteractionSystem({ actions, isNight, output }: InteractionOptions): InteractionSystem {
  const objects = new Map<string, WorldObject>();
  const discovered = new Set<string>();
  let state = NO_INTERACTION;

  const publish = (change: Partial<InteractionState>) => {
    state = { ...state, ...change };
    output(state);
  };
  const contextOf = (object: WorldObject): ActionContext => ({ object, isNight: isNight(), isDiscovered: discovered.has(object.id) });
  const offeredFor = (object: WorldObject) =>
    object.kind.actions.flatMap((id) => {
      const action = actions.get(id);
      return action?.isAvailable(contextOf(object)) ? [{ id, label: action.label }] : [];
    });
  const knownSecret = ({ id, kind }: WorldObject): Note | null =>
    discovered.has(id) && kind.secret ? { text: kind.secret, tone: "discovery" } : null;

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
        ids.forEach((id) => {
          objects.delete(id);
          discovered.delete(id);
        });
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
    },

    perform(id) {
      const object = state.selected;
      if (!object) return { ok: false, reason: "nothing-selected" };
      const action = actions.get(id);
      if (!action) return { ok: false, reason: "unknown-action" };
      if (!object.kind.actions.includes(id)) return { ok: false, reason: "not-offered" };
      const context = contextOf(object);
      if (!action.isAvailable(context)) return { ok: false, reason: "unavailable" };

      const { note, discovers } = action.perform(context);
      if (discovers) discovered.add(object.id);
      publish({ actions: offeredFor(object), note: { text: note, tone: discovers ? "discovery" : "plain" } });
      return { ok: true };
    },
  };
}
