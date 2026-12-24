import { beforeEach, describe, expect, it, vi } from "vitest";
import { createActionRegistry, discover, inspect, type ObjectAction } from "./actions";
import { createPlant } from "@/game/plants/plants";
import type { ObjectKind } from "./kinds";
import type { WorldObject } from "./objects";
import { createInteractionSystem, type InteractionOptions, type InteractionState, NO_INTERACTION } from "./system";

const plain: ObjectKind = { name: "Rock", category: "stone", description: "A rock.", actions: ["inspect"], closer: { day: "Grey.", night: "Dark." } };
const secretive: ObjectKind = { ...plain, name: "Tree", actions: ["inspect", "discover"], closer: { day: "Leafy." }, secret: "A door!" };
const thing = (id: string, kind = plain): WorldObject => ({ id, kind, shapes: [], parts: [], outlines: [] });

let state: InteractionState;
let night: boolean;
/** Stands in for the world, which keeps the discoveries. */
let found: Set<string>;
const output = vi.fn((next: InteractionState) => void (state = next));
const setUp = (extra: ObjectAction[] = [], plantOf: InteractionOptions["plantOf"] = undefined) => createInteractionSystem({ actions: createActionRegistry([inspect, discover, ...extra]), isNight: () => night, isDiscovered: (id) => found.has(id), onDiscover: (id) => void found.add(id), plantOf, output });

beforeEach(() => {
  state = NO_INTERACTION;
  night = false;
  found = new Set();
  output.mockClear();
});

describe("hovering and selecting", () => {
  it("moves between objects and back to nothing", () => {
    const system = setUp();
    system.register([thing("rock"), thing("tree", secretive)]);
    system.hover("rock");
    expect(state.hovered?.id).toBe("rock");
    system.select("rock");
    system.hover("tree");
    expect([state.hovered?.id, state.selected?.id]).toEqual(["tree", "rock"]);
    system.select("tree");
    expect(state.selected?.id).toBe("tree");
    system.hover(null);
    system.select(null);
    expect(state).toEqual(NO_INTERACTION);
  });

  it("stays silent when nothing changes", () => {
    const system = setUp();
    system.register([thing("rock")]);
    system.hover("rock");
    system.hover("rock");
    system.select("rock");
    system.select("rock");
    expect(output).toHaveBeenCalledTimes(2);
  });

  it("treats an unknown object as empty space", () => {
    const system = setUp();
    system.register([thing("rock")]);
    system.select("rock");
    system.select("ghost");
    expect(state.selected).toBeNull();
  });
});

describe("registering objects", () => {
  it("lets go of objects that leave the world", () => {
    const system = setUp();
    const remove = system.register([thing("rock")]);
    system.hover("rock");
    system.select("rock");
    system.perform("inspect");
    remove();
    expect(state).toEqual(NO_INTERACTION);
    system.select("rock");
    expect(state.selected).toBeNull();
  });

  it("rejects duplicates and unknown actions without adding anything", () => {
    const system = setUp();
    system.register([thing("rock")]);
    expect(() => system.register([thing("new"), thing("rock")])).toThrow(/already registered/);
    expect(() => system.register([thing("odd", { ...plain, actions: ["fly"] })])).toThrow(/unknown action "fly"/);
    system.select("new");
    expect(state.selected).toBeNull();
  });
});

describe("actions", () => {
  it("inspects by day and by night", () => {
    const system = setUp();
    system.register([thing("rock")]);
    system.select("rock");
    expect(state.actions).toEqual([{ id: "inspect", label: "Inspect" }]);
    expect(system.perform("inspect")).toEqual({ ok: true });
    expect(state.note).toEqual({ text: "Grey.", tone: "plain" });
    night = true;
    system.perform("inspect");
    expect(state.note?.text).toBe("Dark.");
  });

  it("describes a living plant by its stage", () => {
    const stages = { seed: "Tiny.", sprout: "Small.", young: "Growing.", mature: "Tall.", flowering: "Open!" };
    let growing = createPlant("poppy", "poppy", { x: 0, z: 0 }, 0);
    const system = setUp([], (id) => (id === "poppy" ? growing : undefined));
    system.register([thing("poppy", { ...plain, stages })]);
    system.select("poppy");
    system.perform("inspect");
    expect(state.note?.text).toBe("Tiny.");
    growing = { ...growing, stage: "flowering" };
    system.perform("inspect");
    expect(state.note?.text).toBe("Open!");
  });

  it("remembers discoveries the world already holds", () => {
    found.add("tree");
    const system = setUp();
    system.register([thing("tree", secretive)]);
    system.select("tree");
    expect(state.note).toEqual({ text: "A door!", tone: "discovery" });
    expect(state.actions.map(({ id }) => id)).toEqual(["inspect"]);
  });

  it("offers a discovery once per object and remembers it", () => {
    const system = setUp();
    system.register([thing("tree-1", secretive), thing("tree-2", secretive)]);
    system.select("tree-1");
    expect(state.actions.map(({ id }) => id)).toEqual(["inspect", "discover"]);
    system.perform("discover");
    expect(state.note).toEqual({ text: "A door!", tone: "discovery" });
    expect(state.actions.map(({ id }) => id)).toEqual(["inspect"]);
    expect(system.perform("discover")).toEqual({ ok: false, reason: "unavailable" });

    system.select("tree-2");
    expect(state.note).toBeNull();
    expect(state.actions).toHaveLength(2);
    system.select("tree-1");
    expect(state.note?.text).toBe("A door!");
  });

  it("refuses what is not allowed, and changes nothing", () => {
    const system = setUp();
    system.register([thing("rock")]);
    expect(system.perform("inspect")).toEqual({ ok: false, reason: "nothing-selected" });
    system.select("rock");
    const before = state;
    expect(system.perform("discover")).toEqual({ ok: false, reason: "not-offered" });
    expect(system.perform("harvest")).toEqual({ ok: false, reason: "unknown-action" });
    expect(state).toBe(before);
  });

  it("accepts new actions without changes to the system", () => {
    const greet: ObjectAction = { id: "greet", label: "Greet", isAvailable: ({ isNight }) => !isNight, perform: ({ object }) => ({ note: `Hello, ${object.kind.name}.` }) };
    const system = setUp([greet]);
    system.register([thing("rock", { ...plain, actions: ["greet"] })]);
    system.select("rock");
    system.perform("greet");
    expect(state.note?.text).toBe("Hello, Rock.");
    night = true;
    expect(system.perform("greet")).toEqual({ ok: false, reason: "unavailable" });
  });

  it("rejects badly named and repeated actions", () => {
    const registry = createActionRegistry([inspect]);
    expect(() => registry.register(inspect)).toThrow(/already registered/);
    expect(() => registry.register({ ...inspect, id: "Look Closer" })).toThrow(/not a valid action id/);
  });
});
