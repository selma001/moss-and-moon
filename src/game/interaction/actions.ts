import type { Creature } from "@/game/creatures/creature";
import type { Plant } from "@/game/plants/plants";
import type { WorldObject } from "./objects";

/** Lowercase words joined by dashes, such as "inspect". */
export type ActionId = string;

export interface ActionContext {
  object: WorldObject;
  isNight: boolean;
  /** Whether the secret of this object has been found. */
  isDiscovered: boolean;
  /** Set when the object is a living plant. */
  plant?: Plant | undefined;
  /** Set when the object is a creature. */
  creature?: Creature | undefined;
}

/** What an action asks for. The interaction system carries it out, so actions never change anything themselves. */
export interface ActionOutcome {
  note: string;
  discovers?: boolean;
}

export interface ObjectAction {
  id: ActionId;
  label: string;
  /** Whether it makes sense right now. An action that is not available is neither shown nor run. */
  isAvailable(context: ActionContext): boolean;
  perform(context: ActionContext): ActionOutcome;
}

export interface ActionRegistry {
  register(action: ObjectAction): void;
  get(id: ActionId): ObjectAction | undefined;
}

export function createActionRegistry(actions: readonly ObjectAction[] = []): ActionRegistry {
  const known = new Map<ActionId, ObjectAction>();
  const register = (action: ObjectAction) => {
    if (!/^[a-z]+(-[a-z]+)*$/.test(action.id)) throw new Error(`"${action.id}" is not a valid action id`);
    if (known.has(action.id)) throw new Error(`Action "${action.id}" is already registered`);
    known.set(action.id, action);
  };
  actions.forEach(register);
  return { register, get: (id) => known.get(id) };
}

export const inspect: ObjectAction = {
  id: "inspect",
  label: "Inspect",
  isAvailable: () => true,
  perform: ({ object: { kind }, isNight, plant, creature }) => ({
    note: (plant && kind.stages?.[plant.stage]) || (creature && kind.activities?.[creature.activity]) || (isNight && kind.closer.night) || kind.closer.day,
  }),
};

export const discover: ObjectAction = {
  id: "discover",
  label: "Discover",
  isAvailable: ({ object, isDiscovered }) => object.kind.secret !== undefined && !isDiscovered,
  perform: ({ object }) => ({ note: object.kind.secret ?? "", discovers: true }),
};
