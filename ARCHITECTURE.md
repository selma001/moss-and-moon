# Architecture

## Layers

```
views        src/components, src/app     React, React Three Fiber, HUD
stores       src/store                   Zustand: the only link between session and views
session      src/game/session            load, tick, autosave, flush
persistence  src/game/save               IndexedDB, versions, recovery
interaction  src/game/interaction        what can be selected, and what can be done with it
simulation   src/game/{simulation,time,world,environment,plants}   pure functions
```

`src/game/{simulation,time,world,environment,plants,save,interaction}` may not import React, Three.js, Zustand, components or stores. All but `save` may not call `Math.random` or `Date.now` either. ESLint enforces both rules.

## Simulation

`advanceWorld(world, now, config)` returns a new world. It works out elapsed time from timestamps, runs whole fixed ticks and keeps the remainder.

- One tick is one in-game minute. By default that is one real second, so a day lasts 24 real minutes. Change `msPerTick` for another pace.
- Live play, hidden tabs and offline progression all use this one function, so they cannot disagree.
- At most 8 real hours (20 in-game days) are simulated after an absence.
- If the device clock moves backwards, the world re-anchors to the new time.
- Every system is called from `stepWorld`, in a fixed order. See "The living world".

Randomness comes from `createRng(seed, stream)`. Give each system its own stream name, so adding a draw in one never changes another.

## The living world

`stepWorld` runs these in order. Each step reads only what earlier ones produced.

| Step | Where | What it does |
| --- | --- | --- |
| 1. Clock | `simulation/engine.ts` | Adds one tick |
| 2. Weather | `environment/weather.ts` | Starts the next spell when the current one ends |
| 3. Environment | `environment/environment.ts` | Combines hour, weather and season into sunlight, night, rain, wind and warmth |
| 4. Plants | `plants/plants.ts` | Uses water, changes health, grows |

- **One clock.** Seasons and sunlight are worked out from `tick`. Only the current weather spell is stored.
- **Weather** is a spell with a kind, a start and an end. Spell number `n` uses its own random stream, so the same seed always gives the same weather. A table says what may follow what, and seasons change the odds. Changes blend over 45 ticks.
- **Seasons** last 7 days. The last day of a season drifts into the next.
- **Plants** are stepped every 10th tick of the world clock, always the same ones however the time is divided. That keeps 8 hours of catch-up around 20 ms, and the `plants` list keeps its identity in between, so nothing redraws needlessly.
- **Plants never die.** Lack of water or light slows them to 12% at worst for each cause, and health stops falling at 0.35.

### What is stored

| Field | Contents |
| --- | --- |
| `weather` | `kind`, `previous`, `startedAt`, `endsAt`, `spell` |
| `plants[]` | `id`, `species`, `x`, `z`, `stage`, `progress`, `water`, `health`, `plantedAt`, `updatedAt` |
| `discoveries[]` | `objectId` and the `tick` it was found, oldest first |

### Extend it

- **Tune** weather, seasons or species in their tables: `WEATHER`, `SEASON_EFFECTS`, `SPECIES`. No code changes.
- **Add a species:** an entry in `SPECIES`, a model in `components/game/models/plants.ts`, a text in `KINDS` and a size in `PLANT_SIZES`. TypeScript names whatever is missing.
- **Add a system** (creatures in M4): a pure step called from `stepWorld` after the plants. It gets the same `Environment`.
- **Watering:** `waterPlant(plant, amount)` exists and is tested, but nothing calls it yet. Add an action outcome that the game session applies, the way `discover` works.
- **Planting:** adding to `plants` is enough. The scene notices new ids by itself.

### How it is drawn

- One mesh per species contains soil, seedling, leaves, buds and flowers. The shader scales each part of each plant, so a species is one draw call at any mix of stages. `plantForm` gives the sizes and is continuous, so nothing pops.
- `applyWeather` lays weather and season over `sampleSky`. Everything that reads `currentSky` follows.
- Rain is one instanced draw call moved by its shader, and is not drawn in dry weather.
- Wind, rain, wetness and seasonal leaf colour are shared uniforms set once per frame in `island.tsx`.
- Create a material with shared uniforms using `new ShaderMaterial`, not `<shaderMaterial uniforms>`. React Three Fiber copies uniforms given in JSX, and the copy never changes. This had frozen the water since M1.

## Session

`createGameSession` runs on timers, not animation frames: it updates four times a second and saves every 15 seconds, when the tab is hidden and when the screen closes. Its storage, clock and seed source are passed in, so it is tested without a browser.

## Saves

Each save is `{ format, version, savedAt, world }`, checked with Zod on load.

| Situation | What happens |
| --- | --- |
| Older version | Migrated one version at a time |
| Latest save damaged | Moved to `quarantine`; the previous save is loaded |
| Every save damaged | All moved to `quarantine`; a new island starts and the player is told |
| Save from a newer build | Left untouched; the game asks the player to reload |
| Storage unavailable | Playable, with a visible warning. Nothing is written that session |

### Version 2

Version 2 added `weather`, `plants` and `discoveries`. Opening a version 1 island keeps its name, seed, age and time, starts it in sunshine, gives it the first plants and an empty collection. The version 1 save stays in the `previous` slot until the second save.

To change `WorldState`: raise `SAVE_VERSION`, add a migration in `migrations.ts`, update `worldSchema`, and add a test.

Settings live in `localStorage`, separately from the island.

## Rendering

- `/` contains no Three.js. The game is a separate chunk loaded on `/game`.
- Scene components read the store inside `useFrame`. Changing values never pass through React state.
- `sampleSky(minuteOfDay)` is a pure function that provides every light and sky colour.
- `src/game/terrain` describes the island as pure functions of the seed: height, coastline, water and where everything stands. The scene only draws the result.
- Every repeated object is an `InstancedMesh`. Colours are baked into vertices, so nearly everything shares a few materials.
- Wind, water and night glow run in shaders. Shared values are updated once per frame in `scene-kit.tsx`.
- Shadows are redrawn four times a second, because the sun moves slowly.
- Tone mapping is off, because filmic curves crushed the pastel palette.
- Detail levels are defined in `src/game/quality/quality.ts`. "Auto" starts from a guess about the device and steps down if frame rate stays low.

## Camera

The limits are in `src/game/camera/limits.ts`. The closer the camera is, the higher it must stay, so it cannot enter the trees or pass below the island. `camera-moves.ts` applies the limit to where the camera is heading. Limiting it mid-glide would bend its goal, which once made "Reset view" end at the wrong angle.

## Interaction

```
pointer → Picker → interaction system → interaction store → panel, highlights, selection light
                         ↑ perform(action)  ←  panel buttons
```

| Part | Where | Job |
| --- | --- | --- |
| Kinds | `src/game/interaction/kinds.ts` | Name, category, texts and allowed actions of each sort of object |
| Objects | `objects.ts` | Builds the objects of an island from its layout: stable id, model copies, pick shapes, outline |
| Actions | `actions.ts` | The action registry, with Inspect and Discover |
| System | `system.ts` | The only place that changes what is hovered or selected, and that runs actions |
| Taps | `tap.ts` | Tells a click from a drag, a pinch and a long press |
| Views | `src/components/game/interaction` | Raycasting, glow and selection light |

- Rays test simple shapes that are never drawn, not the detailed models. There is at most one ray per frame, and none while nothing moves.
- The picker only listens. It never stops an event, so the camera controls are unaffected.
- The glow is one number per model copy, read by the shared materials. It adds no draw calls. A GLB that keeps its own material does not glow, so use a shared material name.
- Hover and selection reach React only when they change. Fading runs in `useFrame`.

### Add an action

1. Write an `ObjectAction` with an `id`, a `label`, `isAvailable(context)` and `perform(context)`.
2. Register it in `src/store/interaction-store.ts`.
3. Add its id to the `actions` of each kind that offers it. The panel shows the button by itself.

`perform` changes nothing. It returns an outcome, and the system carries it out after checking that the action exists, is offered by that object and is available. An action that changes the world adds a kind of outcome that is handed to the game session. Discover is the example: `discovers` → `onDiscover` → `session.discover`, which stores and saves it.

### Add an object

Describe it in `KINDS`, then add it in `createIslandObjects` or call `interaction.register(objects)` from the feature that owns it. `register` returns a function that removes the objects again. It refuses duplicate ids and unknown actions. Something with its own renderer calls `highlights.attachSurface(id, setGlow)` to receive the glow. Something that grows sets `base` and is resized with `pickScene.resize`. Moving creatures will need a similar call in M4.

## Models

`src/game/assets/manifest.ts` lists every object. `url: null` means it is built in code by `src/components/game/models`.

To replace one with a GLB:

1. Export it in the units of the built-in model, with its origin on the ground and its front facing +Z.
2. Put it in `public/models` and set its `url` in the manifest.
3. Name a material `solid`, `canopy`, `grass`, `window` or `spirit` to use the shared version, with its wind or night glow. Shared materials take their colours from vertex colours. Any other name keeps the file's own material.

Files are cached and shared between copies. The built-in model shows while a file loads, and stays if the file is missing or broken. Meshopt compression works. Draco is off, because its decoder would be fetched from another server.

## Decisions

| Decision | Reason |
| --- | --- |
| TypeScript 6.0, not 7 | `eslint-config-next` requires a version below 6.1 |
| ESLint 9, not 10 | Chosen for compatibility with the Next.js plugin set. npm marks it as no longer supported, so revisit |
| Rapier, GSAP, Supabase and the Anthropic SDK not installed | Each is added with the first feature that uses it |
| Folders appear only with working code | The brief asks for no empty structure |

## Security

There are no secrets and no API routes yet. When AI arrives in M6, keys stay in server-only environment variables, requests are rate limited, and responses are validated with Zod before use. `.env*` files are ignored by git.
