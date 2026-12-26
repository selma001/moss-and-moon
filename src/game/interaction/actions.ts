import { canTalk } from "@/game/conversation/facts";
import type { Creature } from "@/game/creatures/creature";
import type { Harvest } from "@/game/gathering/gathering";
import type { ItemId } from "@/game/items/items";
import type { Plant } from "@/game/plants/plants";
import type { WorldObject } from "./objects";

/** Lowercase words joined by dashes, such as "inspect". */
export type ActionId = string;

export interface ActionContext {
  object: WorldObject;
  isNight: boolean;
  /** Whether the secret of this object has been found. */
  isDiscovered: boolean;
  /** How many secrets of the island have been found. */
  secretsFound: number;
  /** Set when the object is a living plant. */
  plant?: Plant | undefined;
  /** Set when the object is a creature. */
  creature?: Creature | undefined;
  /** Set when the object can be gathered from. */
  harvest?: Harvest | undefined;
  /** What a creature would take from the satchel right now. */
  gifts?: readonly ItemId[] | undefined;
}

/**
 * What an action asks for. The interaction system carries it out, so actions never change anything
 * themselves. A request that reaches the world answers with a note of its own.
 */
export interface ActionOutcome {
  note: string;
  discovers?: boolean;
  /** The player had a closer look. */
  observes?: boolean;
  requests?: "gather" | "put-away" | "give" | "talk";
}

export interface ObjectAction {
  id: ActionId;
  label: string;
  /** Whether it makes sense right now. An action that is not available is neither shown nor run. */
  isAvailable(context: ActionContext): boolean;
  /** Items the player picks from first. The one they pick goes along with the request. */
  choices?(context: ActionContext): readonly ItemId[];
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
    observes: true,
  }),
};

export const discover: ObjectAction = {
  id: "discover",
  label: "Discover",
  isAvailable: ({ object: { kind }, isDiscovered, secretsFound }) => kind.secret !== undefined && !isDiscovered && secretsFound >= (kind.secretAfter ?? 0),
  perform: ({ object }) => ({ note: object.kind.secret ?? "", discovers: true }),
};

const gathering = (id: ActionId, label: string): ObjectAction => ({
  id,
  label,
  isAvailable: ({ harvest }) => harvest?.status === "ready",
  perform: ({ harvest }) => ({ note: harvest?.resource.note ?? "", requests: "gather" }),
});
export const collect = gathering("collect", "Collect");
export const gather = gathering("gather", "Gather");

export const putAway: ObjectAction = {
  id: "put-away",
  label: "Put in satchel",
  isAvailable: () => true,
  perform: () => ({ note: "", requests: "put-away" }),
};

export const give: ObjectAction = {
  id: "give",
  label: "Give a gift",
  isAvailable: ({ gifts = [] }) => gifts.length > 0,
  choices: ({ gifts = [] }) => gifts,
  perform: () => ({ note: "", requests: "give" }),
};

export const talk: ObjectAction = {
  id: "talk",
  label: "Talk",
  isAvailable: ({ creature }) => creature !== undefined && canTalk(creature),
  perform: () => ({ note: "", requests: "talk" }),
};
