import { meetPlayer } from "@/game/creatures/behavior";
import { type CraftResult, craft } from "@/game/crafting/crafting";
import { gather, type GatherResult } from "@/game/gathering/gathering";
import type { DecorationId, Pose } from "@/game/placement/decorations";
import { placeItem, type PlacingResult, takeBack, type TakingResult } from "@/game/placement/placing";
import type { SaveRepository } from "@/game/save/repository";
import { advanceWorld, DEFAULT_SIMULATION, type SimulationConfig, surroundingsOf } from "@/game/simulation/engine";
import { addDiscovery } from "@/game/world/discoveries";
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
}

export interface GameSession {
  start(): Promise<void>;
  /** Writes the current state immediately, for example when the tab is hidden. */
  flush(): Promise<void>;
  /** Adds a found object to the island's discoveries, and saves. */
  discover(objectId: string): void;
  /** The player turns to a creature, looking from the given direction. It reacts in its own way. */
  meet(creatureId: string, viewer: { x: number; z: number }): void;
  /** Takes what an object has to give. */
  gather(objectId: string): GatherResult | Closed;
  craft(recipeId: string): CraftResult | Closed;
  place(item: DecorationId, pose: Pose): PlacingResult | Closed;
  /** Puts a placed decoration back into the satchel. */
  putAway(decorationId: string): TakingResult | Closed;
  startOver(): Promise<void>;
  dispose(): Promise<void>;
}

/** The answer when there is no island to change. */
export interface Closed {
  ok: false;
  reason: "closed";
}
const CLOSED: Closed = { ok: false, reason: "closed" };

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
}: SessionOptions): GameSession {
  let world: WorldState | undefined;
  let arrival: Arrival = { kind: "new" };
  let canSave = true;
  let disposed = false;
  let timers: ReturnType<typeof setInterval>[] = [];

  const publish = (next: WorldState) => {
    world = next;
    output.setSession({ phase: "ready", world: next, arrival });
  };

  const update = () => {
    if (!world) return;
    const { world: next } = advanceWorld(world, now(), config);
    if (next !== world) publish(next);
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
  const change = <R extends { ok: boolean }>(attempt: (world: WorldState) => R, apply: (world: WorldState, result: Extract<R, { ok: true }>) => WorldState): R | Closed => {
    update();
    if (!world || disposed) return CLOSED;
    const result = attempt(world);
    if (!result.ok) return result;
    publish(apply(world, result as Extract<R, { ok: true }>));
    void flush();
    return result;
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
        const { world: next, ticks } = advanceWorld(loaded.world, now(), config);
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

    discover(objectId) {
      update();
      if (!world || disposed) return;
      const discoveries = addDiscovery(world.discoveries, objectId, world.tick);
      if (discoveries === world.discoveries) return;
      publish({ ...world, discoveries });
      void flush();
    },

    meet(creatureId, viewer) {
      update();
      const creature = world?.creatures.find(({ id }) => id === creatureId);
      if (!world || !creature || disposed) return;
      const reaction = meetPlayer(creature, viewer, surroundingsOf(world), world.creatures);
      if (reaction !== creature) publish({ ...world, creatures: world.creatures.map((other) => (other === creature ? reaction : other)) });
    },

    gather: (objectId) => change((now) => gather(now, objectId), (now, { inventory, gathered }) => ({ ...now, inventory, gathered })),
    craft: (recipeId) => change((now) => craft(now, recipeId), (now, { inventory }) => ({ ...now, inventory })),
    place: (item, pose) => change((now) => placeItem(now, item, pose), (now, { inventory, decorations, creatures }) => ({ ...now, inventory, decorations, creatures })),
    putAway: (id) => change((now) => takeBack(now, id), (now, { inventory, decorations }) => ({ ...now, inventory, decorations })),

    async startOver() {
      if (disposed || !world) return;
      if (canSave) await repository.clear();
      if (disposed) return;
      arrival = { kind: "new" };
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
