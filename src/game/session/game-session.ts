import { canTalk } from "@/game/conversation/facts";
import { listen, meetPlayer } from "@/game/creatures/behavior";
import { type CraftResult, craft } from "@/game/crafting/crafting";
import type { GameEvent } from "@/game/discovery/events";
import { dress, markRead, record } from "@/game/discovery/journal";
import type { Journal } from "@/game/discovery/milestones";
import { type Season, seasonAt } from "@/game/environment/seasons";
import { bondWith, GOOD_FRIEND, heartsOf, MAX_WARMTH, visit } from "@/game/friendship/bonds";
import { giveGift, type GivingResult } from "@/game/friendship/gifts";
import { gather, type GatherResult } from "@/game/gathering/gathering";
import type { ItemId } from "@/game/items/items";
import type { DecorationId, Pose } from "@/game/placement/decorations";
import { placeItem, type PlacingResult, takeBack, type TakingResult } from "@/game/placement/placing";
import type { SaveRepository } from "@/game/save/repository";
import { advanceWorld, DEFAULT_SIMULATION, type SimulationConfig, surroundingsOf } from "@/game/simulation/engine";
import { settleMoonrest } from "@/game/world/moonrest";
import { createWorld, type WorldState } from "@/game/world/world";
import type { Arrival, Persistence, SessionView } from "@/store/world-store";

export interface SessionOutput {
  setSession(view: SessionView): void;
  setPersistence(status: Persistence): void;
}

export interface SessionOptions {
  repository: SaveRepository;
  output: SessionOutput;
  now?: () => number;
  createSeed?: () => number;
  config?: SimulationConfig;
  updateEveryMs?: number;
  saveEveryMs?: number;
  /** Whether the player can see the island right now. What happens unseen is not remembered as an experience. */
  isWatched?: () => boolean;
}

export interface GameSession {
  start(): Promise<void>;
  /** Writes the current state immediately, for example when the tab is hidden. */
  flush(): Promise<void>;
  /** Tells the journal what the player just did. Saves if there was anything new in it. */
  report(event: Extract<GameEvent, { type: "looked" | "inspected" | "secret-found" }>): void;
  /** The player has looked through the journal. */
  readJournal(): void;
  /** Changes the title or the cover, if they have been unlocked. */
  dressJournal(wish: Parameters<typeof dress>[1]): void;
  /** The player turns to a creature, looking from the given direction. It reacts in its own way, and remembers. */
  meet(creatureId: string, viewer: { x: number; z: number }): void;
  /** The player is talking to a creature. It stops to listen. Nothing that is said changes the island. */
  talkTo(creatureId: string, viewer: { x: number; z: number }): void;
  /** Takes what an object has to give. */
  gather(objectId: string): GatherResult | Closed;
  craft(recipeId: string): CraftResult | Closed;
  place(item: DecorationId, pose: Pose): PlacingResult | Closed;
  /** Puts a placed decoration back into the satchel. */
  putAway(decorationId: string): TakingResult | Closed;
  /** Hands one item from the satchel to a creature. */
  give(creatureId: string, item: ItemId): GivingResult | Closed;
  startOver(): Promise<void>;
  dispose(): Promise<void>;
}

/** The answer when there is no island to change. */
export interface Closed {
  ok: false;
  reason: "closed";
}
const CLOSED: Closed = { ok: false, reason: "closed" };

/** What to tell the journal when a creature has warmed to the player. */
function grewCloser(objectId: string, before: WorldState, after: WorldState): GameEvent[] {
  const [then, now] = [before, after].map(({ bonds }) => heartsOf(bondWith(bonds, objectId) ?? { warmth: 0 })) as [number, number];
  return now > then ? [{ type: "grew-closer", objectId, hearts: now }] : [];
}

const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;

/**
 * Owns the life of one play session: load, tick, autosave, flush.
 * It runs on timers, not animation frames, so the world never depends on frame rate.
 */
export function createGameSession({
  repository,
  output,
  now = Date.now,
  createSeed = randomSeed,
  config = DEFAULT_SIMULATION,
  updateEveryMs = 250,
  saveEveryMs = 15_000,
  isWatched = () => true,
}: SessionOptions): GameSession {
  let world: WorldState | undefined;
  let arrival: Arrival = { kind: "new" };
  let canSave = true;
  let disposed = false;
  /** The season the player last saw. */
  let lastSeason: Season | undefined;
  let timers: ReturnType<typeof setInterval>[] = [];

  const publish = (next: WorldState) => {
    world = next;
    output.setSession({ phase: "ready", world: next, arrival });
  };

  const update = () => {
    if (!world) return;
    const { world: next } = advanceWorld(world, now(), config);
    if (next === world) return;
    if (!isWatched()) return publish(next);
    const remembered = record(next, { type: "time-passed", since: lastSeason ?? seasonAt(next.tick) });
    lastSeason = seasonAt(next.tick);
    publish(remembered);
  };

  const flush = async () => {
    if (!world || !canSave) return;
    update();
    try {
      await repository.save(world, now());
      if (!disposed) output.setPersistence({ kind: "saved" });
    } catch (error) {
      console.error("Could not save the island", error);
      if (!disposed) output.setPersistence({ kind: "failed" });
    }
  };

  const begin = (next: WorldState, how: Arrival) => {
    arrival = how;
    publish(next);
    timers = [setInterval(update, updateEveryMs), setInterval(() => void flush(), saveEveryMs)];
  };

  /** Brings the world up to date, applies one change by its own rules, and saves. A change that fails leaves everything as it was. */
  const change = <R extends { ok: boolean }>(attempt: (world: WorldState) => R, apply: (world: WorldState, result: Extract<R, { ok: true }>) => WorldState, eventsOf: (result: Extract<R, { ok: true }>, before: WorldState, after: WorldState) => GameEvent[] = () => []): R | Closed => {
    update();
    if (!world || disposed) return CLOSED;
    const result = attempt(world);
    if (!result.ok) return result;
    const done = result as Extract<R, { ok: true }>;
    const next = apply(world, done);
    publish(eventsOf(done, world, next).reduce(record, next));
    void flush();
    return result;
  };

  const changeJournal = (edit: (world: WorldState) => Journal) => {
    if (!world || disposed) return;
    const journal = edit(world);
    if (journal === world.journal) return;
    publish({ ...world, journal });
    void flush();
  };

  return {
    async start() {
      output.setSession({ phase: "loading" });
      output.setPersistence({ kind: "pending" });

      const loaded = await repository.load(now()).catch((error: unknown) => {
        console.error("Could not open island storage", error);
        return undefined;
      });
      if (disposed) return;

      if (loaded?.status === "newer-version") {
        output.setSession({ phase: "blocked", reason: "newer-version" });
        return;
      }

      if (loaded?.status === "loaded") {
        lastSeason = seasonAt(loaded.world.tick);
        const { world: next, ticks } = advanceWorld(settleMoonrest(loaded.world), now(), config);
        begin(next, loaded.from === "previous" ? { kind: "restored-backup" } : { kind: "returned", ticksAway: ticks });
      } else {
        begin(createWorld(createSeed(), now()), { kind: loaded?.status === "damaged" ? "replaced-damaged" : "new" });
      }

      if (!loaded) {
        // Saving now could overwrite an island that simply failed to load.
        canSave = false;
        output.setPersistence({ kind: "unavailable" });
        return;
      }
      await flush();
    },

    flush,

    report(event) {
      update();
      if (!world || disposed) return;
      const next = record(world, event);
      if (next === world) return;
      // Finding the way to Moonrest changes more than the journal.
      publish(settleMoonrest(next));
      void flush();
    },

    readJournal: () => changeJournal(markRead),
    dressJournal: (wish) => changeJournal(({ journal }) => dress(journal, wish)),

    meet(creatureId, viewer) {
      update();
      const creature = world?.creatures.find(({ id }) => id === creatureId);
      if (!world || !creature || disposed) return;
      const bond = bondWith(world.bonds, creatureId);
      const reaction = meetPlayer(creature, viewer, surroundingsOf(world), world.creatures, bond && { warmth: bond.warmth / MAX_WARMTH, isGoodFriend: heartsOf(bond) >= GOOD_FRIEND });
      const bonds = visit(world.bonds, creature, world.tick);
      if (reaction === creature && bonds === world.bonds) return;
      const next = { ...world, bonds, creatures: world.creatures.map((other) => (other === creature ? reaction : other)) };
      publish(grewCloser(creatureId, world, next).reduce(record, next));
      if (bonds !== world.bonds) void flush();
    },

    talkTo(creatureId, viewer) {
      update();
      const creature = world?.creatures.find(({ id }) => id === creatureId);
      if (!world || !creature || disposed || !canTalk(creature)) return;
      const listening = listen(creature, viewer, world.tick);
      publish({ ...world, creatures: world.creatures.map((other) => (other === creature ? listening : other)) });
    },

    gather: (objectId) => change((now) => gather(now, objectId), (now, { inventory, gathered }) => ({ ...now, inventory, gathered }), ({ items }) => [{ type: "gathered", objectId, items }]),
    craft: (recipeId) => change((now) => craft(now, recipeId), (now, { inventory }) => ({ ...now, inventory }), ({ made }) => [{ type: "crafted", item: made.item }]),
    place: (item, pose) => change((now) => placeItem(now, item, pose), (now, { inventory, decorations, creatures }) => ({ ...now, inventory, decorations, creatures }), () => [{ type: "placed", item }]),
    putAway: (id) => change((now) => takeBack(now, id), (now, { inventory, decorations }) => ({ ...now, inventory, decorations })),

    give: (creatureId, item) =>
      change(
        (now) => giveGift(now, creatureId, item),
        (now, { creatures, bonds, inventory }) => ({ ...now, creatures, bonds, inventory }),
        ({ reaction }, before, after) => [{ type: "gave", objectId: creatureId, item, isFavourite: reaction === "favourite" }, ...grewCloser(creatureId, before, after)],
      ),

    async startOver() {
      if (disposed || !world) return;
      if (canSave) await repository.clear();
      if (disposed) return;
      arrival = { kind: "new" };
      lastSeason = undefined;
      publish(createWorld(createSeed(), now()));
      await flush();
    },

    async dispose() {
      if (disposed) return;
      timers.forEach(clearInterval);
      const saving = flush();
      disposed = true;
      await saving;
    },
  };
}
