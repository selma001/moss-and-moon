import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { LoadResult, SaveRepository } from "@/game/save/repository";
import { createWorld, type WorldState } from "@/game/world/world";
import type { Persistence, SessionView } from "@/store/world-store";
import { createGameSession } from "./game-session";

const T0 = 1_800_000_000_000;

function setup(load: () => Promise<LoadResult>) {
  const saved: WorldState[] = [];
  const views: SessionView[] = [];
  const persistence: Persistence[] = [];
  const repository = {
    load,
    save: vi.fn(async (world: WorldState) => void saved.push(world)),
    clear: vi.fn(async () => {}),
  } satisfies SaveRepository;
  let seed = 100;
  const session = createGameSession({
    repository,
    createSeed: () => seed++,
    output: { setSession: (v) => views.push(v), setPersistence: (p) => persistence.push(p) },
  });
  return { session, repository, saved, views, persistence };
}

const readyWorld = (views: SessionView[]) => {
  const last = views.at(-1);
  if (last?.phase !== "ready") throw new Error(`Expected a ready session, got ${last?.phase}`);
  return last;
};

beforeEach(() => {
  vi.useFakeTimers({ now: T0 });
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("creates and saves a new island, then ticks and autosaves", async () => {
  const { session, saved, views } = setup(async () => ({ status: "empty" }));
  await session.start();
  expect(readyWorld(views).arrival).toEqual({ kind: "new" });
  expect(saved).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(15_000);
  expect(readyWorld(views).world.tick).toBe(15);
  expect(saved.at(-1)?.tick).toBe(15);
});

it("catches up on time away", async () => {
  const world = createWorld(1, T0 - 120_000);
  const { session, views } = setup(async () => ({ status: "loaded", world, from: "current" }));
  await session.start();
  expect(readyWorld(views)).toMatchObject({ arrival: { kind: "returned", ticksAway: 120 }, world: { tick: 120 } });
});

it("stays playable but never saves when storage cannot be read", async () => {
  const { session, repository, views, persistence } = setup(() => Promise.reject(new Error("blocked")));
  await session.start();
  await vi.advanceTimersByTimeAsync(40_000);
  await session.dispose();
  expect(readyWorld(views).world.tick).toBe(40);
  expect(persistence.at(-1)).toEqual({ kind: "unavailable" });
  expect(repository.save).not.toHaveBeenCalled();
});

it("does not touch a save from a newer build", async () => {
  const { session, repository, views } = setup(async () => ({ status: "newer-version" }));
  await session.start();
  await vi.advanceTimersByTimeAsync(40_000);
  await session.dispose();
  expect(views.at(-1)).toEqual({ phase: "blocked", reason: "newer-version" });
  expect(repository.save).not.toHaveBeenCalled();
});

it("reports a failed save and recovers on the next one", async () => {
  const { session, repository, persistence } = setup(async () => ({ status: "empty" }));
  repository.save.mockRejectedValueOnce(new Error("quota"));
  await session.start();
  expect(persistence.at(-1)).toEqual({ kind: "failed" });
  await vi.advanceTimersByTimeAsync(15_000);
  expect(persistence.at(-1)).toEqual({ kind: "saved" });
});

it("starts over with a different island", async () => {
  const { session, repository, saved, views } = setup(async () => ({ status: "empty" }));
  await session.start();
  const first = readyWorld(views).world.seed;
  await session.startOver();
  expect(repository.clear).toHaveBeenCalledOnce();
  expect(readyWorld(views).world.seed).not.toBe(first);
  expect(saved.at(-1)?.seed).toBe(readyWorld(views).world.seed);
});

it("keeps discoveries in the world, once each, and saves them at once", async () => {
  const { session, saved, views } = setup(async () => ({ status: "empty" }));
  await session.start();
  await vi.advanceTimersByTimeAsync(4000);
  session.report({ type: "secret-found", objectId: "sprout" });
  session.report({ type: "secret-found", objectId: "sprout" });
  await vi.advanceTimersByTimeAsync(0);
  const secrets = () => readyWorld(views).world.discoveries.filter(({ id }) => id.startsWith("secret:"));
  expect(secrets()).toEqual([{ id: "secret:sprout", about: "sprout", tick: 4 }]);
  expect(saved).toHaveLength(2);
  expect(saved.at(-1)?.discoveries).toEqual(readyWorld(views).world.discoveries);
  await vi.advanceTimersByTimeAsync(3000);
  expect(secrets()).toHaveLength(1);

  await session.startOver();
  expect(readyWorld(views).world.discoveries).toEqual([]);
});

it("does nothing when disposed before loading finishes", async () => {
  let finish: (result: LoadResult) => void = () => {};
  const { session, repository, views } = setup(() => new Promise((resolve) => (finish = resolve)));
  const starting = session.start();
  await session.dispose();
  finish({ status: "empty" });
  await starting;
  await vi.advanceTimersByTimeAsync(40_000);
  expect(views).toEqual([{ phase: "loading" }]);
  expect(repository.save).not.toHaveBeenCalled();
});

it("saves once more on dispose, then stops", async () => {
  const { session, saved } = setup(async () => ({ status: "empty" }));
  await session.start();
  await vi.advanceTimersByTimeAsync(3000);
  await session.dispose();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(saved.map((world) => world.tick)).toEqual([0, 3]);
});

it("lets the player meet a creature, and nobody else reacts", async () => {
  const world = createWorld(7, T0);
  const { session, views } = setup(async () => ({ status: "loaded", world, from: "current" }));
  await session.start();
  const before = readyWorld(views).world.creatures;
  const puffkin = before.find(({ species }) => species === "puffkin")!;
  session.meet(puffkin.id, { x: 0, z: 10 });
  const after = readyWorld(views).world.creatures;
  expect(after.find(({ id }) => id === puffkin.id)).toMatchObject({ activity: "greeting", focus: "player" });
  expect(after.filter((creature, i) => creature !== before[i])).toHaveLength(1);
  const count = views.length;
  session.meet("nobody", { x: 0, z: 10 });
  expect(readyWorld(views).world.creatures).toEqual(after);
  expect(views.length - count).toBeLessThan(2);
  session.dispose();
});

const loadedWith = (change: Partial<WorldState>) => setup(async () => ({ status: "loaded", world: { ...createWorld(7, T0), ...change }, from: "current" }));

it("gathers, crafts, places and puts away, and saves every step", async () => {
  const { session, saved, views } = loadedWith({ inventory: [{ item: "stone", count: 1 }] });
  await session.start();
  expect(session.gather("rock-1")).toMatchObject({ ok: true });
  expect(session.gather("rock-1")).toEqual({ ok: false, reason: "not-ready" });
  await vi.advanceTimersByTimeAsync(0);
  expect(saved.at(-1)?.gathered).toHaveLength(1);

  expect(session.craft("pebble-path")).toMatchObject({ ok: true });
  expect(session.craft("pebble-path")).toEqual({ ok: false, reason: "missing-ingredients" });

  const result = session.place("pebble-path", { x: -0.2, z: 0.95, turn: 0 });
  if (!result.ok) throw new Error(result.reason);
  await vi.advanceTimersByTimeAsync(0);
  expect(saved.at(-1)).toMatchObject({ inventory: [{ item: "moss", count: 1 }, { item: "pebble-path", count: 1 }], decorations: [{ id: result.placed.id }] });

  expect(session.putAway(result.placed.id)).toMatchObject({ ok: true });
  expect(session.putAway(result.placed.id)).toEqual({ ok: false, reason: "not-there" });
  expect(readyWorld(views).world).toMatchObject({ decorations: [], inventory: [{ item: "moss", count: 1 }, { item: "pebble-path", count: 2 }] });
});

it("changes and saves nothing when something is refused", async () => {
  const { session, saved, views } = loadedWith({});
  await session.start();
  const [before, saves] = [readyWorld(views).world, saved.length];
  expect(session.craft("garden-bench").ok).toBe(false);
  expect(session.gather("cottage-1").ok).toBe(false);
  expect(session.place("moon-orb", { x: 0, z: 4, turn: 0 })).toEqual({ ok: false, reason: "not-owned" });
  await vi.advanceTimersByTimeAsync(0);
  expect(readyWorld(views).world).toBe(before);
  expect(saved).toHaveLength(saves);
});

it("lets things grow back while the player is away", async () => {
  const { session } = setup(async () => ({ status: "loaded", world: { ...createWorld(7, T0 - 3 * 3_600_000), gathered: [{ objectId: "rock-1", gatheredAt: 0, readyAt: 300 }] }, from: "current" }));
  await session.start();
  expect(session.gather("rock-1")).toMatchObject({ ok: true });
});

it("refuses changes before there is an island, and after it is closed", async () => {
  const { session } = loadedWith({});
  expect(session.gather("rock-1")).toEqual({ ok: false, reason: "closed" });
  await session.start();
  await session.dispose();
  expect(session.gather("rock-1")).toEqual({ ok: false, reason: "closed" });
});

it("writes gathering, crafting and placing into the journal as they happen", async () => {
  const { session, saved, views } = setup(async () => ({ status: "loaded", world: { ...createWorld(1, T0), inventory: [{ item: "stone", count: 3 }] }, from: "current" }));
  await session.start();
  const ids = () => readyWorld(views).world.discoveries.map(({ id }) => id);
  session.report({ type: "looked", objectId: "daisy-1" });
  expect(ids()).toEqual(["nature:daisy"]);
  expect(session.gather("daisy-1").ok).toBe(true);
  expect(ids()).toEqual(["nature:daisy", "collected:daisy", "collected:wildflower-seed", "memory:first-gathering"]);
  expect(session.gather("daisy-1").ok).toBe(false);
  expect(session.craft("pebble-path").ok).toBe(true);
  expect(ids().slice(4)).toEqual(["made:pebble-path", "memory:first-crafted"]);
  await vi.advanceTimersByTimeAsync(0);
  expect(saved.at(-1)?.discoveries).toEqual(readyWorld(views).world.discoveries);
});

it("remembers rain only when somebody is there to see it", async () => {
  let watched = false;
  const world = createWorld(1, T0);
  const views: SessionView[] = [];
  const session = createGameSession({
    repository: { load: async () => ({ status: "loaded", world: { ...world, weather: { ...world.weather, kind: "rainy", endsAt: 500 } }, from: "current" }), save: async () => {}, clear: async () => {} },
    output: { setSession: (view) => views.push(view), setPersistence: () => {} },
    isWatched: () => watched,
  });
  await session.start();
  await vi.advanceTimersByTimeAsync(5000);
  expect(readyWorld(views).world.discoveries).toEqual([]);
  watched = true;
  await vi.advanceTimersByTimeAsync(5000);
  expect(readyWorld(views).world.discoveries).toEqual([{ id: "memory:first-rain", tick: 6 }]);
  await session.dispose();
});

it("notices when the season turned since the island was last seen", async () => {
  const spring = createWorld(1, T0 - 3_600_000);
  const { session, views } = setup(async () => ({ status: "loaded", world: { ...spring, tick: 7 * 1440 - 420 - 60, plants: [], creatures: [], weather: { ...spring.weather, endsAt: 1e6 } }, from: "current" }));
  await session.start();
  await vi.advanceTimersByTimeAsync(1000);
  expect(readyWorld(views).world.discoveries).toMatchObject([{ id: "memory:first-season", about: "summer" }]);
});

it("keeps what was read, and only allows a title and a cover that were earned", async () => {
  const { session, saved, views } = setup(async () => ({ status: "loaded", world: { ...createWorld(1, T0), journal: { milestones: [{ id: "little-botanist", tick: 0 }], read: 0, title: null, cover: "moss" } }, from: "current" }));
  await session.start();
  session.report({ type: "looked", objectId: "pond" });
  session.readJournal();
  session.dressJournal({ title: "garden-keeper", cover: "moonlit" });
  expect(readyWorld(views).world.journal).toMatchObject({ read: 1, title: null, cover: "moss" });
  session.dressJournal({ title: "little-botanist", cover: "meadow" });
  await vi.advanceTimersByTimeAsync(0);
  expect(saved.at(-1)?.journal).toMatchObject({ read: 1, title: "little-botanist", cover: "meadow" });
});

it("remembers a visit, hands over a gift, and writes both down", async () => {
  const fresh = createWorld(2728666226, T0);
  const world: WorldState = { ...fresh, inventory: [{ item: "daisy", count: 1 }], creatures: fresh.creatures.map((creature) => ({ ...creature, behavior: "idle", until: 900 })) };
  const { session, views, saved } = setup(async () => ({ status: "loaded", world, from: "current" }));
  await session.start();
  session.meet("puffkin-1", { x: 0, z: 9 });
  expect(readyWorld(views).world.bonds).toMatchObject([{ creature: "puffkin-1", visits: 1 }]);
  expect(session.give("puffkin-1", "daisy")).toMatchObject({ ok: true });
  expect(session.give("puffkin-1", "daisy")).toEqual({ ok: false, reason: "not-now" });
  await vi.advanceTimersByTimeAsync(0);
  const now = readyWorld(views).world;
  expect(now.inventory).toEqual([]);
  expect(now.discoveries.map(({ id }) => id)).toContain("memory:first-gift");
  expect(saved.at(-1)!.bonds[0]!.gifts).toHaveLength(1);
  await session.dispose();
  expect(session.give("puffkin-1", "daisy")).toEqual({ ok: false, reason: "closed" });
});
