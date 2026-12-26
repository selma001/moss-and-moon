import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Harvest } from "@/game/gathering/gathering";
import { RESOURCES } from "@/game/gathering/resources";
import { collect, createActionRegistry, discover, give, inspect, type ObjectAction, putAway } from "./actions";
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

describe("replacing all objects", () => {
  it("keeps the selection and what it says, unless the object is gone", () => {
    const system = setUp();
    const [tree, rock] = [thing("tree", secretive), thing("rock")];
    system.replace([tree, rock]);
    system.select("tree");
    system.perform("discover");
    const { note } = state;
    expect(note).not.toBeNull();
    system.replace([tree, rock, thing("new")]);
    expect(state).toMatchObject({ selected: { id: "tree" }, note });
    system.replace([rock]);
    expect(state).toMatchObject({ selected: null, actions: [], note: null });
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

describe("asking the world", () => {
  const resource = RESOURCES.daisy!;
  const daisy: ObjectKind = { ...plain, name: "Daisies", actions: ["collect", "inspect"] };
  const placed: ObjectKind = { ...plain, name: "Bench", actions: ["inspect", "put-away"] };
  let harvest: Harvest | undefined;
  const onRequest = vi.fn((_: string, id: string, note: string) => {
    harvest = { status: "regrowing", resource, ticksLeft: 90 };
    return { text: note, tone: "gathered" as const, items: [{ item: "daisy" as const, count: id === "daisy-1" ? 2 : 0 }] };
  });
  const build = () => {
    const system = createInteractionSystem({ actions: createActionRegistry([inspect, discover, collect, putAway]), isNight: () => false, isDiscovered: () => false, onDiscover: () => {}, onRequest, harvestOf: () => harvest, output });
    system.register([thing("daisy-1", daisy), thing("placed-1", placed)]);
    return system;
  };
  beforeEach(() => {
    harvest = { status: "ready", resource };
    onRequest.mockClear();
  });

  it("offers to collect only what is ready, and shows what was collected", () => {
    const system = build();
    system.select("daisy-1");
    expect(state.actions).toEqual([{ id: "collect", label: "Collect" }, { id: "inspect", label: "Inspect" }]);
    expect(system.perform("collect")).toEqual({ ok: true });
    expect(state.note).toEqual({ text: resource.note, tone: "gathered", items: [{ item: "daisy", count: 2 }] });
    expect(state.actions.map(({ id }) => id)).toEqual(["inspect"]);
    expect(system.perform("collect")).toEqual({ ok: false, reason: "unavailable" });
    expect(onRequest).toHaveBeenCalledTimes(1);
  });

  it("offers it again once it has grown back, and says nothing if nothing changed", () => {
    const system = build();
    system.select("daisy-1");
    system.perform("collect");
    output.mockClear();
    system.refresh();
    expect(output).not.toHaveBeenCalled();
    harvest = { status: "ready", resource };
    system.refresh();
    expect(state.actions.map(({ id }) => id)).toEqual(["collect", "inspect"]);
  });

  it("asks for a choice first where one is needed, and accepts only what it offered", () => {
    let gifts: ("daisy" | "stone")[] = ["daisy", "stone"];
    const system = createInteractionSystem({ actions: createActionRegistry([inspect, give]), isNight: () => false, isDiscovered: () => false, onDiscover: () => {}, onRequest, giftsOf: () => gifts, output });
    system.register([thing("puffkin-1", { ...plain, name: "Biscuit", actions: ["inspect", "give"] })]);
    system.select("puffkin-1");
    expect(state.actions).toEqual([{ id: "inspect", label: "Inspect" }, { id: "give", label: "Give a gift", choices: ["daisy", "stone"] }]);
    onRequest.mockClear();
    expect(system.perform("give")).toEqual({ ok: false, reason: "needs-choice" });
    expect(system.perform("give", "glowcap")).toEqual({ ok: false, reason: "needs-choice" });
    expect(onRequest).not.toHaveBeenCalled();
    expect(system.perform("give", "stone")).toEqual({ ok: true });
    expect(onRequest).toHaveBeenCalledWith("give", "puffkin-1", "", "stone");
    gifts = ["daisy"];
    system.refresh();
    expect(state.actions[1]!.choices).toEqual(["daisy"]);
    gifts = [];
    system.refresh();
    expect(state.actions.map(({ id }) => id)).toEqual(["inspect"]);
  });

  it("lets go of something that was put away", () => {
    const system = build();
    let remove = () => {};
    onRequest.mockImplementationOnce((_, __, note) => {
      remove();
      return { text: note, tone: "gathered", items: [] };
    });
    remove = system.register([thing("placed-2", placed)]);
    system.select("placed-2");
    expect(system.perform("put-away")).toEqual({ ok: true });
    expect(onRequest).toHaveBeenCalledWith("put-away", "placed-2", "", undefined);
    expect(state).toEqual(NO_INTERACTION);
  });
});
