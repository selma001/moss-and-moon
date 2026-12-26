import { describe, expect, it } from "vitest";
import { CREATURE_SPECIES_IDS } from "@/game/creatures/species";
import { recipeById, RECIPES } from "@/game/crafting/recipes";
import { KINDS } from "@/game/interaction/kinds";
import { standingOn } from "@/game/interaction/standing";
import type { Decoration } from "@/game/placement/decorations";
import { SPECIES_IDS } from "@/game/plants/species";
import { createWorld, type WorldState } from "@/game/world/world";
import { definitionOf, DISCOVERIES, DISCOVERY_CATEGORIES, type DiscoveryCategory, natureIdOf } from "./definitions";
import { isDiscovered, register } from "./discoveries";
import type { GameEvent } from "./events";
import { dress, markRead, record } from "./journal";
import { hasReward, MILESTONE_IDS, MILESTONES, progressOf, rewardsOf } from "./milestones";
import { countNew, detailsOf, pagesOf, tallyOf } from "./pages";

const NOON = 300;
const NIGHT = 1000;
const world: WorldState = { ...createWorld(2728666226, 0), tick: NOON };
const play = (from: WorldState, ...events: GameEvent[]) => events.reduce(record, from);
const look = (objectId: string): GameEvent => ({ type: "looked", objectId });
const inspect = (objectId: string): GameEvent => ({ type: "inspected", objectId });
const idsIn = ({ discoveries }: WorldState) => discoveries.map(({ id }) => id);
const CATEGORIES = Object.keys(DISCOVERY_CATEGORIES) as DiscoveryCategory[];
const decorations = (count: number) => Array.from({ length: count }, (_, i): Decoration => ({ id: `placed-${i}`, item: "flower-pot", x: i, z: 0, turn: 0 }));

describe("the definitions", () => {
  it("have ids of their own, and words for every entry", () => {
    expect(new Set(DISCOVERIES.map(({ id }) => id)).size).toBe(DISCOVERIES.length);
    for (const { id, form, title, description, hint } of DISCOVERIES) {
      expect(id).toMatch(/^[a-z]+:[a-z0-9-]+(\.[a-z-]+)?$/);
      if (form === "entry") expect([title, description, hint].every((text) => text.length > 2), id).toBe(true);
    }
  });

  it("cover every plant, every creature that can live here, and every kind of object", () => {
    for (const species of SPECIES_IDS) expect(definitionOf(`plant:${species}`)).toBeDefined();
    for (const { id } of world.creatures) expect(definitionOf(`creature:${id}`)).toBeDefined();
    for (const kind of new Set(standingOn(world.seed).values())) expect(definitionOf(natureIdOf(kind)), kind).toBeDefined();
  });

  it("tell the secrets that the objects themselves hold", () => {
    for (const [id, kind] of standingOn(world.seed)) {
      const { secret } = KINDS[kind] as { secret?: string };
      expect(definitionOf(`secret:${id}`)?.description, id).toBe(secret);
    }
  });
});

describe("registering", () => {
  it("adds what is new, with its time, oldest first", () => {
    const first = register([], [{ id: "plant:poppy", about: "poppy-1" }], 5);
    expect(register(first, [{ id: "nature:pond" }], 9)).toEqual([{ id: "plant:poppy", about: "poppy-1", tick: 5 }, { id: "nature:pond", tick: 9 }]);
  });

  it("changes nothing, not even the list, for what is already known", () => {
    const known = register([], [{ id: "plant:poppy" }, { id: "plant:poppy" }], 5);
    expect(known).toHaveLength(1);
    expect(register(known, [{ id: "plant:poppy", about: "poppy-2" }], 80)).toBe(known);
  });

  it.each(["", "plant:cactus", "poppy", "toString", "secret:cottage-1", "creature:dragon-1", "sighting:poppy.sleeping"])("refuses %j", (id) => {
    const none = register([], [], 0);
    expect(register(none, [{ id }], 1)).toBe(none);
  });
});

describe("what happens in the game", () => {
  it("meeting a creature writes down its family, its name and the first encounter", () => {
    const met = play(world, look("lumi-1"));
    expect(met.discoveries).toEqual(["species:lumi", "creature:lumi-1", "memory:first-creature"].map((id) => ({ id, about: "lumi-1", tick: NOON })));
    expect(idsIn(play(met, look("lumi-2"))).slice(3)).toEqual(["creature:lumi-2"]);
  });

  it("all eleven inhabitants can be met", () => {
    const all = play(world, ...world.creatures.map(({ id }) => look(id)));
    expect(idsIn(all).filter((id) => id.startsWith("creature:"))).toHaveLength(11);
    // The fifth family lives where nobody has been yet.
    expect(tallyOf(all, "creatures")).toEqual({ found: 15, total: 16 });
  });

  it("a glowcap is a mushroom, whether it stands alone or in the ring", () => {
    expect(idsIn(play(world, look("glowcap-1")))).toEqual(["nature:glowcap"]);
    expect(idsIn(play(world, look("glowcap-ring-1")))).toEqual(["nature:glowcap"]);
  });

  it("finding something and collecting it are two things", () => {
    const seen = play(world, look("blossom-tree-1"));
    expect(detailsOf(seen, "nature:blossom-tree")?.collects).toEqual([{ item: "moon-blossom", isCollected: false }]);
    const taken = play(seen, { type: "gathered", objectId: "blossom-tree-1", items: [{ item: "moon-blossom", count: 2 }] });
    expect(detailsOf(taken, "nature:blossom-tree")?.collects).toEqual([{ item: "moon-blossom", isCollected: true }]);
    expect(idsIn(taken)).toContain("memory:first-gathering");
  });

  it("a closer look adds what was seen to the page", () => {
    const [mossling] = world.creatures;
    const busy = { ...world, creatures: [{ ...mossling!, activity: "studying" as const }, ...world.creatures.slice(1)] };
    const before = detailsOf(play(busy, look(mossling!.id)), "species:mossling")!.notes!;
    const after = detailsOf(play(busy, inspect(mossling!.id)), "species:mossling")!.notes!;
    expect(before.seen).toEqual([]);
    expect(after.seen).toEqual(["It leans in close, tilting its head to see better."]);
    expect(after.left).toBe(before.left - 1);
  });

  it("a plant's page grows with each stage that was seen", () => {
    const at = (stage: "young" | "flowering") => ({ plants: world.plants.map((plant) => ({ ...plant, stage })) });
    const young = play({ ...world, ...at("young") }, inspect("poppy-1"));
    expect(detailsOf(young, "plant:poppy")).toMatchObject({ notes: { seen: ["Feathery leaves and thin, bending stems."], left: 4 } });
    expect(detailsOf(play({ ...young, ...at("flowering") }, inspect("poppy-2")), "plant:poppy")!.notes!.seen).toHaveLength(2);
  });

  it("a secret is revealed once, and becomes the first memory of its kind", () => {
    const found = play(world, { type: "secret-found", objectId: "stream" });
    expect(isDiscovered(found.discoveries, "stream")).toBe(true);
    expect(found.discoveries.at(-1)).toMatchObject({ id: "memory:first-discovery", about: "secret:stream" });
    expect(play(found, { type: "secret-found", objectId: "stream" })).toBe(found);
    expect(idsIn(play(found, { type: "secret-found", objectId: "sprout" })).filter((id) => id === "memory:first-discovery")).toHaveLength(1);
  });

  it("some things only count after dark", () => {
    expect(idsIn(play(world, inspect("pond")))).toEqual(["nature:pond"]);
    expect(idsIn(play({ ...world, tick: NIGHT }, look("pond")))).toEqual(["nature:pond"]);
    expect(idsIn(play({ ...world, tick: NIGHT }, inspect("pond")))).toEqual(["nature:pond", "night:pond"]);
    expect(idsIn(play({ ...world, tick: NIGHT }, inspect("bridge-1")))).toEqual(["nature:bridge"]);
  });

  it("a Dewdrop splashing is a rare moment only in the rain", () => {
    const splashing = { ...world, creatures: world.creatures.map((creature) => ({ ...creature, activity: "splashing" as const })) };
    const inRain = { ...splashing, weather: { ...world.weather, kind: "rainy" as const } };
    expect(idsIn(play(splashing, inspect("dewdrop-1")))).not.toContain("moment:rain-dance");
    expect(idsIn(play(inRain, inspect("dewdrop-1")))).toContain("moment:rain-dance");
    expect(idsIn(play(inRain, inspect("mossling-1")))).not.toContain("moment:rain-dance");
  });

  it("the first mushroom lantern has a memory of its own", () => {
    expect(idsIn(play(world, { type: "crafted", item: "flower-pot" }, { type: "crafted", item: "mushroom-lantern" }))).toEqual(["made:flower-pot", "memory:first-crafted", "made:mushroom-lantern", "memory:first-lantern"]);
  });

  it("means nothing for things that do not exist, or when nothing happened", () => {
    expect(play(world, look("nobody"), inspect("dragon-1"), { type: "secret-found", objectId: "nobody" })).toBe(world);
    expect(play(world, { type: "time-passed", since: "spring" })).toBe(world);
  });
});

describe("the pages", () => {
  it("start out empty, and count only what lives on this island", () => {
    for (const category of CATEGORIES) expect(tallyOf(world, category).found).toBe(0);
    expect(tallyOf(world, "creatures").total).toBe(CREATURE_SPECIES_IDS.length + 11);
  });

  it("never give away what has not been found", () => {
    for (const category of CATEGORIES) {
      for (const page of pagesOf(world, category)) {
        const { title, description } = definitionOf(page.id)!;
        const shown = JSON.stringify({ ...page, id: "" });
        expect(page.title).toBeNull();
        expect(shown).not.toContain(description);
        if (category === "secrets" || category === "memories") expect(shown).not.toContain(title);
        expect(detailsOf(world, page.id)).toBeUndefined();
      }
    }
    for (const page of pagesOf(world, "secrets")) expect(page.picture).toEqual({ of: "mystery" });
    const text = JSON.stringify(pagesOf(world, "creatures"));
    for (const { name } of world.creatures) expect(text).not.toContain(name);
  });

  it("describe every entry once it is found", () => {
    const all = DISCOVERIES.filter(({ form }) => form === "entry").map(({ id }) => ({ id, tick: 5 }));
    for (const category of CATEGORIES) {
      for (const { id } of pagesOf({ ...world, discoveries: all }, category)) expect(detailsOf({ ...world, discoveries: all }, id)?.description.length, id).toBeGreaterThan(5);
    }
  });

  it("know a creature by its name, and its favourite place only when that was discovered", () => {
    const met = play(world, look("puffkin-1"));
    const { name } = world.creatures.find(({ id }) => id === "puffkin-1")!;
    expect(detailsOf(met, "creature:puffkin-1")).toMatchObject({ title: name, found: "Day 1, 12:00, in spring", facts: [{ text: "You have not found out yet." }] });
    expect(detailsOf(play(met, { type: "secret-found", objectId: "puffkin-1" }), "creature:puffkin-1")!.facts[0]!.text).not.toBe("You have not found out yet.");
  });

  it("mark what is new until the journal has been read", () => {
    const seen = play(world, inspect("pond"), look("daisy-1"));
    expect(countNew(seen)).toBe(2);
    const read = { ...seen, journal: markRead(seen) };
    expect(countNew(read)).toBe(0);
    expect(markRead(read)).toBe(read.journal);
    expect(pagesOf(play(read, look("rock-1")), "nature").filter(({ isNew }) => isNew).map(({ title }) => title)).toEqual(["Mossy rock"]);
  });
});

describe("milestones", () => {
  it("are reached by playing, once, and stay reached", () => {
    const three = play(world, look("sprout"), look("poppy-1"), look("sunflower-1"));
    expect(progressOf(three, "little-botanist")).toEqual({ count: 3, goal: 4, isReached: false });
    const four = play({ ...three, tick: 777 }, look("foxglove-1"));
    expect(four.journal.milestones).toEqual([{ id: "little-botanist", tick: 777 }]);
    expect(play({ ...four, tick: 900 }, look("hydrangea-1")).journal.milestones).toEqual([{ id: "little-botanist", tick: 777 }]);
  });

  it("greet whoever has met all four families", () => {
    expect(play(world, ...CREATURE_SPECIES_IDS.map((species) => look(`${species}-1`))).journal.milestones.map(({ id }) => id)).toEqual(["creature-friend"]);
  });

  it("count different things made, not how many", () => {
    const pots = play(world, ...Array.from({ length: 6 }, (): GameEvent => ({ type: "crafted", item: "flower-pot" })));
    expect(progressOf(pots, "little-artisan").count).toBe(1);
  });

  it("keep a garden keeper's title when decorations are put away again", () => {
    const kept = record({ ...world, decorations: decorations(5) }, { type: "placed", item: "flower-pot" });
    expect(progressOf({ ...kept, decorations: [] }, "garden-keeper")).toEqual({ count: 5, goal: 5, isReached: true });
  });

  it("can all be reached", () => {
    const everything = { ...world, decorations: decorations(40), discoveries: DISCOVERIES.map(({ id }) => ({ id, tick: 0 })) };
    expect(play(everything, look("pond")).journal.milestones).toHaveLength(MILESTONE_IDS.length);
  });

  it("unlock their rewards, and nothing else does", () => {
    expect(rewardsOf(world.journal)).toEqual([]);
    const journal = { ...world.journal, milestones: [{ id: "little-botanist" as const, tick: 1 }] };
    expect(hasReward(journal, "meadow")).toBe(true);
    expect(hasReward(journal, "fireflies")).toBe(false);
    expect(dress(journal, { cover: "moonlit", title: "garden-keeper" })).toBe(journal);
    expect(dress(journal, { cover: "meadow", title: "little-botanist" })).toMatchObject({ cover: "meadow", title: "little-botanist" });
  });

  it("promise only recipes that exist and wait for that very milestone", () => {
    for (const id of MILESTONE_IDS) for (const reward of MILESTONES[id].rewards) if (reward.type === "recipe") expect(recipeById(reward.id)?.unlock).toMatchObject({ milestone: id });
    for (const { unlock } of RECIPES) if (unlock && "milestone" in unlock) expect(rewardsOf({ milestones: [{ id: unlock.milestone, tick: 0 }] }).some(({ type }) => type === "recipe")).toBe(true);
  });
});
