import { describe, expect, it } from "vitest";
import { meetPlayer } from "@/game/creatures/behavior";
import type { Creature } from "@/game/creatures/creature";
import { CREATURE_SPECIES_IDS } from "@/game/creatures/species";
import { record } from "@/game/discovery/journal";
import { detailsOf, pagesOf } from "@/game/discovery/pages";
import { ITEM_IDS } from "@/game/items/items";
import { advanceWorld, surroundingsOf } from "@/game/simulation/engine";
import { createWorld, type WorldState } from "@/game/world/world";
import { type Bond, bondWith, CLOSENESS, DEAR_FRIEND, FRIEND, heartsOf, MAX_WARMTH, paceOf, visit } from "./bonds";
import { companionsOf, fondnessBetween, type Friendship, stepFriendships } from "./friendships";
import { favouriteGiftOf, giftsFor, giveGift, isGift, reactionTo, thanksFor } from "./gifts";
import { memoriesOf, someOf } from "./memories";

const DAY = 1440;
const world = createWorld(2728666226, 0);
const awake = (id: string, from: WorldState = world): Creature => ({ ...from.creatures.find((creature) => creature.id === id)!, behavior: "idle", activity: "looking-around", path: [] });
const visits = (creature: Creature, days: number) => Array.from({ length: days }).reduce<readonly Bond[]>((bonds, _, day) => visit(bonds, creature, day * DAY), []);

describe("visits", () => {
  it("are remembered from the first one on, and count once a day", () => {
    const pip = awake("puffkin-1");
    const once = visit([], pip, 10);
    expect(once).toMatchObject([{ creature: "puffkin-1", metAt: 10, visits: 1, gifts: [] }]);
    expect(visit(once, pip, 500)).toBe(once);
    expect(visit(once, pip, 10 + DAY)[0]).toMatchObject({ visits: 2, metAt: 10, lastVisitAt: 10 + DAY });
  });

  it("go unnoticed by somebody who is asleep", () => {
    const none: Bond[] = [];
    expect(visit(none, { ...awake("puffkin-1"), behavior: "sleep" }, 10)).toBe(none);
  });

  it("warm everyone at their own pace: a Puffkin sooner than a Lumi", () => {
    const [puffkin, lumi] = ["puffkin-1", "lumi-1"].map((id) => visits(awake(id), 4)[0]!.warmth);
    expect(puffkin).toBeGreaterThan(lumi! * 1.5);
    for (const { personality } of world.creatures) expect(paceOf(personality)).toBeGreaterThanOrEqual(0.5);
  });

  it("are never forgotten: a long absence costs nothing", () => {
    const creature = awake("mossling-1");
    const before = visits(creature, 5);
    const later = visit(before, creature, 400 * DAY);
    expect(later[0]!.warmth).toBeGreaterThan(before[0]!.warmth);
    // And time by itself changes nothing either.
    const away = advanceWorld({ ...world, bonds: before }, 5 * DAY * 1000).world;
    expect(away.bonds).toBe(before);
  });

  it("lead to every step of closeness in the end, and never beyond", () => {
    const dear = visits(awake("lumi-1"), 200)[0]!;
    expect(dear.warmth).toBe(MAX_WARMTH);
    expect(heartsOf(dear)).toBe(DEAR_FRIEND);
    expect(CLOSENESS.map(({ from }) => heartsOf({ warmth: from }))).toEqual([0, 1, 2, 3, 4]);
  });
});

describe("gifts", () => {
  const giver: WorldState = { ...world, tick: 40, creatures: world.creatures.map(({ id }) => awake(id)), inventory: [{ item: "daisy", count: 2 }, { item: "garden-bench", count: 1 }, { item: "stone", count: 1 }] };

  it("are anything from the satchel but what was made by hand", () => {
    expect(giftsFor(giver.creatures[0]!, [], giver.inventory, 40)).toEqual(["daisy", "stone"]);
    expect(giveGift(giver, "puffkin-1", "garden-bench")).toEqual({ ok: false, reason: "not-now" });
  });

  it("leave the satchel, are remembered, and show on the creature", () => {
    const given = giveGift(giver, "puffkin-1", "daisy");
    if (!given.ok) throw new Error(given.reason);
    expect(given.inventory[0]).toEqual({ item: "daisy", count: 1 });
    expect(bondWith(given.bonds, "puffkin-1")!.gifts).toEqual([{ item: "daisy", count: 1, firstAt: 40, lastAt: 40 }]);
    expect(given.creatures.find(({ id }) => id === "puffkin-1")).toMatchObject({ focus: "player", updatedAt: 40 });
  });

  it("are given once a day, only to those who are awake, and only if the player has them", () => {
    const given = giveGift(giver, "puffkin-1", "daisy");
    if (!given.ok) throw new Error(given.reason);
    const after = { ...giver, ...given };
    expect(giveGift(after, "puffkin-1", "daisy")).toEqual({ ok: false, reason: "not-now" });
    expect(giveGift({ ...after, tick: 40 + DAY }, "puffkin-1", "daisy")).toMatchObject({ ok: true });
    expect(giveGift({ ...giver, creatures: giver.creatures.map((creature) => ({ ...creature, behavior: "sleep" as const })) }, "puffkin-1", "daisy")).toEqual({ ok: false, reason: "not-now" });
    expect(giveGift(giver, "puffkin-1", "glowcap")).toEqual({ ok: false, reason: "not-now" });
    expect(giveGift(giver, "dragon-1", "daisy")).toEqual({ ok: false, reason: "nobody" });
  });

  it("please everyone, and one thing above all", () => {
    for (const creature of world.creatures) {
      const favourite = favouriteGiftOf(creature);
      expect(isGift(favourite)).toBe(true);
      const warmth = (item: typeof favourite) => {
        const result = giveGift({ ...giver, creatures: [awake(creature.id)], inventory: [{ item, count: 1 }] }, creature.id, item);
        return result.ok ? result.bonds[0]!.warmth : 0;
      };
      const others = ITEM_IDS.filter((item) => isGift(item) && item !== favourite);
      for (const item of others) expect(warmth(item)).toBeLessThan(warmth(favourite));
      expect(Math.min(...others.map(warmth))).toBeGreaterThan(0);
      expect(reactionTo(creature, favourite)).toBe("favourite");
    }
  });

  it("have thanks for every family, and names that fit into a sentence", () => {
    const thanks = CREATURE_SPECIES_IDS.flatMap((species) => (["favourite", "liked", "kind"] as const).map((reaction) => thanksFor({ ...world.creatures[0]!, species }, reaction)));
    expect(new Set(thanks).size).toBe(thanks.length);
    expect((["daisy", "sunflower-seed", "moonbell-dew", "moss", "pine-cone"] as const).map(someOf)).toEqual(["a daisy", "some sunflower seeds", "some moonbell dew", "some cushion moss", "a fir cone"]);
  });
});

describe("how friendship shows", () => {
  const meet = (id: string, bond?: { warmth: number; isGoodFriend: boolean }) => meetPlayer({ ...awake(id), busyUntil: 0 }, { x: 0, z: 9 }, surroundingsOf({ ...world, tick: 50 }), [], bond);

  it("a Lumi that trusts the player no longer slips away", () => {
    const lumi = world.creatures.find(({ species }) => species === "lumi")!.id;
    expect(meet(lumi).behavior).toBe("flee");
    expect(meet(lumi, { warmth: 0.9, isGoodFriend: false }).behavior).not.toBe("flee");
  });

  it("a good friend is greeted with a little celebration", () => {
    expect(meet("puffkin-1").activity).toBe("greeting");
    expect(meet("puffkin-1", { warmth: 0.7, isGoodFriend: true })).toMatchObject({ behavior: "play", activity: "bouncing", focus: "player" });
  });
});

describe("friendships among creatures", () => {
  const meeting = (a: Creature, b: Creature, tick: number) => [{ ...a, focus: b.id, updatedAt: tick }, { ...b, focus: a.id, updatedAt: tick }];

  it("grow each time two of them stop for each other, and only then", () => {
    const [a, b] = [awake("mossling-1"), awake("puffkin-1")];
    const none: Friendship[] = [];
    expect(stepFriendships(none, [a, b], 7)).toBe(none);
    const met = stepFriendships(none, meeting(b, a, 7), 7);
    expect(met).toMatchObject([{ between: ["mossling-1", "puffkin-1"], since: 7, lastAt: 7 }]);
    expect(stepFriendships(met, meeting(a, b, 7), 8)).toBe(met);
    const again = stepFriendships(met, meeting(a, b, 90), 90);
    expect(again[0]!.warmth).toBeGreaterThan(met[0]!.warmth);
    expect(again[0]).toMatchObject({ since: 7, lastAt: 90 });
  });

  it("form by themselves, and differ from pair to pair", () => {
    const later = advanceWorld(world, 8 * DAY * 1000).world;
    const warmths = later.friendships.map(({ warmth }) => warmth);
    expect(warmths.length).toBeGreaterThan(10);
    expect(Math.max(...warmths)).toBeGreaterThan(5 * Math.min(...warmths));
    const [closest] = later.friendships.toSorted((a, b) => b.warmth - a.warmth);
    expect(companionsOf(later.friendships, closest!.between[0])[0]!.id).toBe(closest!.between[1]);
    expect(fondnessBetween(later.friendships, closest!.between[1], closest!.between[0])).toBeGreaterThan(0);
  });
});

describe("the journal", () => {
  const known: WorldState = { ...world, tick: 3 * DAY, bonds: [{ creature: "puffkin-1", warmth: 40, metAt: 20, visits: 3, lastVisitAt: 3 * DAY, gifts: [{ item: "stone", count: 2, firstAt: 30, lastAt: 3 * DAY }] }] };
  const met = record(record(known, { type: "looked", objectId: "puffkin-1" }), { type: "grew-closer", objectId: "puffkin-1", hearts: FRIEND });

  it("tells what a creature remembers, and nothing that did not happen", () => {
    expect(detailsOf(met, "creature:puffkin-1")!.bond).toMatchObject({ label: "Friend", hearts: FRIEND, remembers: ["You first met on day 1.", "You have come by on 3 different days.", "You brought it a smooth stone on day 4.", "You have given it a smooth stone twice."], favouriteGift: null, friends: [] });
    expect(memoriesOf({ ...known.bonds[0]!, visits: 1, gifts: [] })).toEqual(["You first met on day 1."]);
    expect(pagesOf(met, "creatures").find(({ id }) => id === "creature:puffkin-1")!.hearts).toBe(FRIEND);
  });

  it("names a favourite gift only once it was given", () => {
    const favourite = favouriteGiftOf(world.creatures.find(({ id }) => id === "puffkin-1")!);
    const given = { ...met, bonds: [{ ...met.bonds[0]!, gifts: [{ item: favourite, count: 1, firstAt: 5, lastAt: 5 }] }] };
    expect(detailsOf(given, "creature:puffkin-1")!.bond!.favouriteGift).toBe(favourite);
  });

  it("does not name friends the player has not met", () => {
    const friends = { ...met, friendships: [{ between: ["lumi-1", "puffkin-1"] as const, warmth: 70, since: 1, lastAt: 2 }] };
    expect(detailsOf(friends, "creature:puffkin-1")!.bond).toMatchObject({ friends: [], strangers: 1 });
    const { name } = world.creatures.find(({ id }) => id === "lumi-1")!;
    expect(detailsOf(record(friends, { type: "looked", objectId: "lumi-1" }), "creature:puffkin-1")!.bond).toMatchObject({ friends: [{ name, isInseparable: true }], strangers: 0 });
  });

  it("keeps the first friend, the first gift and the first favourite as memories", () => {
    const { name } = world.creatures.find(({ id }) => id === "puffkin-1")!;
    expect(detailsOf(met, "memory:first-friend")!.description).toContain(name);
    const gave = record(met, { type: "gave", objectId: "puffkin-1", item: "daisy", isFavourite: true });
    expect(detailsOf(gave, "memory:first-gift")!.description).toContain("a daisy");
    expect(detailsOf(gave, "memory:first-favourite")!.description).toContain(name);
    expect(detailsOf(gave, "memory:dear-friend")).toBeUndefined();
  });

  it("makes a good neighbour of whoever has five friends", () => {
    const five = world.creatures.slice(0, 5).reduce((state, { id }) => record(state, { type: "grew-closer", objectId: id, hearts: FRIEND }), world);
    expect(five.journal.milestones.map(({ id }) => id)).toEqual(["good-neighbour"]);
  });

  it("notices two creatures who are busy with each other", () => {
    const [a, b] = [awake("mossling-1"), awake("puffkin-1")];
    const together = { ...world, creatures: [{ ...a, focus: b.id }, { ...b, focus: a.id }] };
    expect(record(together, { type: "inspected", objectId: a.id }).discoveries.map(({ id }) => id)).toContain("moment:good-company");
    expect(record({ ...together, creatures: [{ ...a, focus: b.id }, b] }, { type: "inspected", objectId: a.id }).discoveries.map(({ id }) => id)).not.toContain("moment:good-company");
  });
});
