# Architecture

## Layers

```
views        src/components, src/app     React, React Three Fiber, HUD
stores       src/store                   Zustand: the only link between session and views
session      src/game/session            load, tick, autosave, flush
persistence  src/game/save               IndexedDB, versions, recovery
interaction  src/game/interaction        what can be selected, and what can be done with it
rules        src/game/{items,gathering,crafting,placement}   what the player can take, make and place
friendship   src/game/friendship         what creatures remember, and who is fond of whom
journal      src/game/discovery          what has been found, and what that unlocks
simulation   src/game/{simulation,time,world,environment,plants,creatures}   pure functions
```

All of these except the views, the stores and the session may not import React, Three.js, Zustand, components or stores. All but `save` may not call `Math.random` or `Date.now` either. ESLint enforces both rules.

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
| 5. Creatures | `creatures/behavior.ts` | Decides what to do next, for whoever has finished what they were doing |
| 6. Friendships | `friendship/friendships.ts` | Notes which two creatures stopped for each other at this tick |

- **One clock.** Seasons and sunlight are worked out from `tick`. Only the current weather spell is stored.
- **Weather** is a spell with a kind, a start and an end. Spell number `n` uses its own random stream, so the same seed always gives the same weather. A table says what may follow what, and seasons change the odds. Changes blend over 45 ticks.
- **Seasons** last 7 days. The last day of a season drifts into the next.
- **Plants** are stepped every 10th tick of the world clock, always the same ones however the time is divided. That keeps their part of 8 hours of catch-up around 20 ms, and the `plants` list keeps its identity in between, so nothing redraws needlessly.
- **Plants never die.** Lack of water or light slows them to 12% at worst for each cause, and health stops falling at 0.35.

### What is stored

| Field | Contents |
| --- | --- |
| `weather` | `kind`, `previous`, `startedAt`, `endsAt`, `spell` |
| `plants[]` | `id`, `species`, `x`, `z`, `stage`, `progress`, `water`, `health`, `plantedAt`, `updatedAt` |
| `creatures[]` | See "Creatures" |
| `bonds[]`, `friendships[]` | See "Friendship" |
| `discoveries[]`, `journal` | See "Discoveries and the journal" |
| `inventory[]`, `gathered[]`, `decorations[]` | See "Items, crafting and placement" |

### Extend it

- **Tune** weather, seasons or species in their tables: `WEATHER`, `SEASON_EFFECTS`, `SPECIES`. No code changes.
- **Add a species:** an entry in `SPECIES`, a model in `components/game/models/plants.ts`, a text in `KINDS` and a size in `PLANT_SIZES`. TypeScript names whatever is missing.
- **Add a system:** a pure step called from `stepWorld`. It gets the same `Environment`.
- **Watering:** `waterPlant(plant, amount)` exists and is tested, but nothing calls it yet. Add an action outcome that the game session applies, the way `requests: "gather"` works.
- **Planting:** adding to `plants` is enough. The scene notices new ids by itself.

### How it is drawn

- One mesh per species contains soil, seedling, leaves, buds and flowers. The shader scales each part of each plant, so a species is one draw call at any mix of stages. `plantForm` gives the sizes and is continuous, so nothing pops.
- `applyWeather` lays weather and season over `sampleSky`. Everything that reads `currentSky` follows.
- Rain is one instanced draw call moved by its shader, and is not drawn in dry weather.
- Wind, rain, wetness and seasonal leaf colour are shared uniforms set once per frame in `island.tsx`.
- Create a material with shared uniforms using `new ShaderMaterial`, not `<shaderMaterial uniforms>`. React Three Fiber copies uniforms given in JSX, and the copy never changes. This had frozen the water since M1.

## Creatures

`src/game/creatures` knows nothing about React, Three.js or the screen.

| File | Job |
| --- | --- |
| `species.ts` | All character, as data: speed, personality, when it is awake, what follows what, favourite places |
| `creature.ts` | One creature, and where it is at any moment |
| `habitat.ts` | Where creatures can walk, the places worth visiting, and routes between them |
| `behavior.ts` | The state machine, needs, meetings and reactions to the player |
| `population.ts` | Who lives on a new island and on Moonrest, and the most an island can hold (24) |

### One plan at a time

A creature holds a single plan: a behavior, a path, a speed, a start (`updatedAt`) and an end (`until`). `whereaboutsAt(creature, tick)` works out its position from that, for any fraction of a tick.

- Movement is equally smooth at any frame rate, and frames never change the simulation.
- A creature object is replaced only when it decides something, every 5 to 90 seconds. Nothing has to be stepped or stored in between.
- Every new plan starts exactly where the old one was at that moment. A test checks that nobody ever jumps.

### Deciding

When a plan ends, `decide` asks in this order:

1. Is it in somebody's way, on the bridge, or inside something? Then it walks off first.
2. Has it arrived somewhere? Then it does what it came for.
3. Does it need sleep, or shelter from the rain?
4. Otherwise it picks from the `next` table of its species, weighted by personality and energy.

A place is chosen by taste, distance, weather, season, the state of the plant there and who else is around. Nobody picks a place that another creature stands at or is heading for.

Two awake creatures that come close may stop to greet or play. Selecting a creature calls `session.meet`: friendly ones turn to the player, shy ones flee and hide until they trust the player, good friends celebrate, sleepers sleep on.

Every decision has its own random stream, made of the seed, the id and a counter. The same island always lives the same life, whether watched or caught up. No AI service is involved.

### Finding the way

The habitat is a grid of 0.2 units, worked out from the seed and the plants and never saved. Water, cottage, garden, trees, rocks and plants are closed; the bridge is open. The first journey to a place works out the shortest way there from everywhere, and later ones reuse it. Straight stretches are then joined and corners rounded. Moonrest lies inside the same grid, but nothing connects it until the floating stones are there, so it is out of reach without a special rule.

### How they are drawn

- One instanced mesh per species. Each vertex carries a `part` (eyes, feet, arms, crest), and the `moving` material moves the parts from four numbers per creature.
- `animation.ts` turns a creature and a moment into a pose. Moods fade into each other, so no change is abrupt. It is pure and tested.
- `signs.ts` draws every mark above their heads, such as sleep and hearts, in one call. Another call draws the shadows beneath them. Creatures add about six draw calls in all.
- `keepApart` makes passing creatures step aside. It is only visual, and the simulation never sees it.
- When the camera is far away, poses update on every second frame.

### Add a species

1. Add its id and an entry in `species.ts`.
2. Add names and a number in `population.ts`.
3. Add a model in `components/game/models/creatures.ts`, with coats.
4. Add its texts in `interaction/creatures.ts`.
5. Add what it likes and how it says thank you in `friendship/gifts.ts`.
6. Add how it talks in `conversation/replies.ts` and `server/creature-talk.ts`.
7. Add its journal page in `discovery/definitions.ts` and its drawing in `journal/art.tsx`.

TypeScript names whatever is missing. Existing islands keep the creatures they have. To bring a new species to them, add a migration.

A GLB can replace a model if it carries the same `part` and `shine` attributes.

## Moonrest

The second island is part of the same world, not a level of its own. There is one clock, one weather, one save and one set of systems.

| File | Job |
| --- | --- |
| `terrain/moonrest.ts` | Where it lies, the waystone, and `isBridgeOpen(discoveries)` |
| `terrain/island.ts` | `island.moonrest` (its shape) and `island.crossing` (the stones). `heightAt` and `reachAt` cover both islands |
| `world/moonrest.ts` | `settleMoonrest` adds what lives there, once |
| `scene/stone-way.tsx` | The stones, and how they rise |

- **Whether the way is open is not stored.** It follows from the discovery `secret:waystone-1`, so the bridge, the journal and the simulation cannot disagree.
- **The waystone can only be read by someone who knows `SECRETS_TO_READ` (3) other secrets.** The button is not offered before, and `discoveriesIn` checks it again.
- **Until then nothing over there can be used.** `kindWithinReach` guards gathering and discoveries, `checkPlacement` refuses the ground, and the picker does not offer its objects. It is always drawn, so the player can wonder about it.
- **`settleMoonrest` may be called at any time.** It runs when an island is loaded and after every discovery, and adds only plants and creatures that are missing. Creatures are not tied to an island: Nimblings may cross over, and others may visit.
- The ends of the crossing are kept free from decorations from the start, so nobody has built in the way when it opens.

## Friendship

`src/game/friendship` holds what creatures remember. Like the rest of the simulation it is pure, and free of React, Three.js and the store.

| File | Job |
| --- | --- |
| `bonds.ts` | What one creature remembers of the player, how fond it is, and the five steps of closeness |
| `gifts.ts` | Who likes what, what can be given right now, and handing something over |
| `friendships.ts` | Which creatures know each other, and how well |
| `memories.ts` | A bond in plain sentences. The journal uses them |

**Stored:**

- `bonds[]`: `{ creature, warmth, metAt, visits, lastVisitAt, gifts: [{ item, count, firstAt, lastAt }] }`, one per creature the player has met. Repeated visits and gifts are counted, not listed, so a bond stays small however long somebody plays.
- `friendships[]`: `{ between: [id, id], warmth, since, lastAt }`, one per pair that has stopped for each other.

**Rules:**

- **Nothing here ever shrinks.** No code reads how long the player was away, and a test checks that days of absence change no bond.
- A visit counts once an island day, and a creature takes one gift a day. Someone asleep notices neither.
- Warmth is multiplied by `paceOf(personality)`: sociable creatures warm up fast, shy ones slowly.
- Each creature has one favourite gift out of those its family likes. It follows from its id and name, so it is not stored.
- Pairs of creatures differ in how well they suit each other. That follows from their ids and names too.
- Fondness changes behavior: trust overcomes shyness, friends seldom pass each other by, and places near a friend are more attractive.

`session.meet` counts the visit and `session.give` hands over a gift. When a creature reaches another step of closeness, the session reports `grew-closer` to the journal.

## Conversations

`src/game/conversation` lets creatures speak. It is pure, and it only reads.

| File | Job |
| --- | --- |
| `facts.ts` | `factsOf(world, id)` copies what is true right now: closeness, mood, weather, memories, friends. `canTalk` says who has time |
| `replies.ts` | The topics and the written replies, one voice per family. `replyTo(topic, facts, asked)` picks a line that fits the facts |
| `request.ts` | The schema of a question to the server, and `readReply`, the only door for words from outside |

```
topic  → factsOf → replyTo ─────────────────────────────┐
                                                         ├→ a line in the panel, and nothing else
own words → factsOf → POST /api/talk → readReply ───────┘
                                  └ null → a written line
```

- The state of a conversation is in `store/conversation-store.ts`. It is not saved, and it cannot reach the session: the store imports no world actions.
- The only effect on the island is that the creature stops and turns to the player (`session.talkTo`). It happens in the same way whatever is said.
- The complete game works with written replies. The text field for the player's own words appears only when `GET /api/talk` says so.

### The server's part

Off by default. It runs only with `CREATURE_TALK_AI=on` **and** a key, so a key that is set for something else never costs anything here. See `.env.example`.

| File | Job |
| --- | --- |
| `server/talk-endpoint.ts` | Checks origin, size and shape, counts the question, and answers with `{ reply }` |
| `server/limits.ts` | 10 questions a minute per visitor, and a daily total for everyone |
| `server/creature-talk.ts` | The prompt, one request to the Claude API without any tools, and what to do when it fails |

- Facts are checked against the game's own lists, so they cannot carry instructions. The player's words are passed on as something that was said, never as a request.
- An answer has to be one short line of plain text. Markup, links, long texts and refusals are dropped, and a written line takes their place.
- Failures are logged by kind. What a player wrote is never logged.
- Limits are counted in memory, so several server processes each keep their own count. A public release needs a shared one (M7).

### Add a topic

Add it to `TOPICS`, give every voice its lines, and return them from `linesAbout`. Use a word in braces for anything that differs, and only say what the facts support. The tests go through every situation.

## Items, crafting and placement

```
panel, satchel, placement bar → stores → session.gather / craft / place / putAway
                                             ↓
                              rule (pure) → { ok, …new values } or { ok: false, reason }
                                             ↓
                                      publish and save
```

| Part | Where | Job |
| --- | --- | --- |
| Items | `items/items.ts` | Every item: id, name, category, rarity, stack size, text |
| Inventory | `items/inventory.ts` | `addItems` and `removeItems` on a list of pockets |
| Resources | `gathering/resources.ts` | What each kind of object gives, and how long it takes to grow back |
| Gathering | `gathering/gathering.ts` | Whether something is ready, and taking it |
| Recipes | `crafting/recipes.ts` | Ingredients, result, category and unlock condition |
| Crafting | `crafting/crafting.ts` | Checks and carries out a recipe |
| Decorations | `placement/decorations.ts` | Footprint and height of everything that can be placed |
| Placement | `placement/placement.ts` | Whether something may stand somewhere |
| Planner | `placement/planner.ts` | The preview: follow, set down, turn, confirm, cancel |

Every rule either succeeds as a whole or changes nothing. The views show the reason in words. They never decide anything.

- **Inventory** is a list of 30 pockets, each `{ item, count }`. Items stack up to `maxStack`. Unknown items, and amounts that are not positive whole numbers, are refused.
- **Gathering** adds an entry `{ objectId, gatheredAt, readyAt }`. Growing back is a comparison with the clock, so it costs nothing and works while the player is away. Entries that are ready are dropped the next time something is gathered.
- **Living plants** give seeds or dew at certain stages. Gathering never changes the plant.
- **Unlocks** are not stored. A recipe names the discoveries or the milestone it needs, and those are saved already.
- **Crafting** removes the ingredients first, then adds the result. A result may therefore use the pocket that its ingredients leave behind.

### Where something may stand

`checkPlacement` runs for the preview and again when the player confirms. It refuses the ends of the way to Moonrest, the coast, water, buildings, the footpath, trees and rocks, growing plants, other decorations and steep ground. The last check fills the creatures' walking map from their home: if more than a small corner would be cut off, the answer is "blocks-way". Pebble paths are flat, so they may lie on the footpath and creatures walk over them.

Placed things are obstacles in the walking map. Creatures whose route or resting place is affected stop and decide again (`makeRoom`). There can be at most 40 decorations.

### How it is drawn

- Decorations are one instanced mesh per kind, all with the `crafted` material. Its `shine` attribute lights parts of a model at night.
- `trims` in the scene kit make single model copies smaller. Picked flowers shrink and grow back with it, and grass gives way to decorations. Nothing renders again in React.
- The preview marches along the line of sight to the ground at most once per frame. While something is being placed, the picker is silent.
- The satchel is a native `<dialog>`. Its contents exist only while it is open.

### Adding items and recipes

**An item:** an entry in `ITEMS` and a picture in `components/ui/item-art.tsx`. TypeScript asks for the picture.

**A resource:** an entry in `RESOURCES` under an existing kind, and `collect` or `gather` in the `actions` of that kind in `interaction/kinds.ts`. To make flowers look picked, add the model to `PICKED` in `scene/upkeep.tsx`.

**A recipe:** an entry in `RECIPES`. Tests check that its ingredients can be gathered.

**A decoration:** an item in the category `crafted`, its shape in `DECORATIONS`, its id in `assets/manifest.ts`, and a builder in `models/decorations.ts`. A test checks that the model stays inside its footprint.

Never rename or remove an item id that players may already have. Add a migration instead.

## Discoveries and the journal

```
panel, satchel, clock → session.report(event) or the session's own changes
                              ↓
          record(world, event):  discoveriesIn → register → milestones
                              ↓
        publish and save → journal store → note, unread mark, pages
```

Whoever reports an event does not know what the journal makes of it, and no system knows the interface.

| Part | Where (`src/game/discovery`) | Job |
| --- | --- | --- |
| Definitions | `definitions.ts` | Everything that can be found: id, category, title, text, hint, picture, group, rarity |
| Discoveries | `discoveries.ts` | `register`: refuses unknown ids and anything already found |
| Events | `events.ts` | What each thing that happens teaches the player |
| Milestones | `milestones.ts` | Goals, rewards, and what the journal itself stores |
| Journal | `journal.ts` | `record`, `markRead`, `dress` (title and cover) |
| Pages | `pages.ts` | What may be shown of an entry. The views get nothing else |
| History | `history.ts` | What a version 4 island already proves |

**Stored:**

- `discoveries[]`: `{ id, tick, about?, isEarlier? }`, oldest first. `about` is the object or item involved. `isEarlier` means it happened before the journal existed, at the latest at this `tick`.
- `journal`: `{ milestones: [{ id, tick }], read, title, cover }`. `read` is how many discoveries the player has had a chance to read about. The rest are "new".

**Ids** start with their family, such as `species:lumi`, `creature:lumi-1`, `plant:poppy`, `nature:pond`, `secret:stream`, `night:cottage`, `moment:rain-dance` and `memory:first-rain`. These are *entries* with a page of their own. `sighting:`, `favourite:`, `collected:`, `made:` and `befriended:` are *notes*: they add a line to another page, or count towards a milestone.

- **Seeing is not collecting.** Selecting something writes its page. Gathering adds `collected:` to it.
- **Secrets stay secret.** `detailsOf` returns nothing for what has not been found, and `pagesOf` gives no title, only a hint. The text is never in the page's markup.
- **Milestones** are checked after every event, and stay reached. Rewards are not stored: they follow from the milestones.
- **Time** counts only while the tab is visible, so rain during an absence is not "seen".
- An event that teaches nothing returns the same world, so nothing is drawn or saved.

### The book

`components/overlays/journal` holds the interface. `journal.tsx` is the cover and is always there. `book.tsx`, with its pages and drawings, is a chunk of its own. It loads when the pointer reaches the button, and exists only while the journal is open. It reads the discoveries, not the whole world, so walking creatures do not redraw it. Drawings are inline SVG in `art.tsx`, without any request.

### Adding discoveries

1. Add the definition in `definitions.ts`. A new kind in `KINDS` needs only a line in `NATURE_GROUPS`. New species of plants and creatures get their pages by themselves, and TypeScript asks for a hint.
2. Return its id from `discoveriesIn`, for an existing event or a new type of `GameEvent`.
3. Report a new event with `session.report(event)`, or with `record(world, event)` inside the session.
4. Draw it in `art.tsx`. TypeScript asks for the picture.

Never rename or remove an id that players may already have. Loading refuses unknown ids, so add a migration.

### Adding milestones

Add an entry to `MILESTONES`: `title`, `description`, `reached`, `goal`, `count(world)` and `rewards`, and an emblem in `journey-view.tsx`. `count` may read the discoveries and the decorations. The page, the note and saving follow from that. On an existing island it is reached at the next event, if it has been earned.

Rewards can be an `illustration` (drawn in `ILLUSTRATIONS`), a `cover` (listed in `COVERS`), a `recipe` (which names the milestone in its `unlock`) or an `effect` (ask `hasReward(journal, id)` where it is drawn, as `scene/fireflies.tsx` does). Nothing the game needs may depend on one.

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

### Version 3

Version 3 added `creatures`. Older islands receive the first population at their current time, and keep everything else. Each creature is checked on load: known species and behavior, a position on the island, a plan of at most 400 ticks, a unique id.

### Version 4

Version 4 added `inventory`, `gathered` and `decorations`. Older islands start with an empty satchel and keep everything else. Checked on load: known items, whole amounts within the stack size, at most 30 pockets and 40 decorations, positions on the island, unique ids, and a regrowth time no longer than the slowest resource.

### Version 5

Version 5 added `journal`, and gave discoveries ids with a family. Nothing else in the island changes. Secrets keep the moment they were found. What the satchel, the gathered things and the decorations prove is written down too, marked `isEarlier`. Creatures, plants and places that were only looked at were never recorded, so they start as not found. Checked on load: known and unique discoveries and milestones, and a title and cover that have been unlocked.

### Version 6

Version 6 added `bonds` and `friendships`. Every creature that was met according to the journal remembers that one meeting. Nothing is known about later visits, so none are invented. Friendships among creatures start to form from then on. Checked on load: warmth between 0 and 100, known gifts, and no creature or pair listed twice.

### Version 7

Version 7 changed no fields. It brought new species, items, plants and discoveries, which an older build would mistake for damage. With the higher number it leaves the save alone instead.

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

Moonrest has limits of its own. The camera may come closer there, and stays higher than anything on the big island next to it. `visitMoonrest` and `goHome` switch between the two.

## Interaction

```
pointer → Picker → interaction system → interaction store → panel, highlights, selection light
                         ↑ perform(action)  ←  panel buttons
```

| Part | Where | Job |
| --- | --- | --- |
| Kinds | `src/game/interaction/kinds.ts` | Name, category, texts and allowed actions of each sort of object |
| Objects | `objects.ts` | Builds the objects of an island from its layout: stable id, model copies, pick shapes, outline |
| Actions | `actions.ts` | The action registry: Inspect, Discover, Collect, Gather and Put in satchel |
| System | `system.ts` | The only place that changes what is hovered or selected, and that runs actions |
| Taps | `tap.ts` | Tells a click from a drag, a pinch and a long press |
| Views | `src/components/game/interaction` | Raycasting, glow and selection light |

- Rays test simple shapes that are never drawn, not the detailed models. There is at most one ray per frame. A resting pointer is checked again ten times a second, because a creature may walk under it.
- The picker only listens. It never stops an event, so the camera controls are unaffected.
- The glow is one number per model copy, read by the shared materials. It adds no draw calls. A GLB that keeps its own material does not glow, so use a shared material name.
- Hover and selection reach React only when they change. Fading runs in `useFrame`.

### Add an action

1. Write an `ObjectAction` with an `id`, a `label`, `isAvailable(context)` and `perform(context)`.
2. Register it in `src/store/interaction-store.ts`.
3. Add its id to the `actions` of each kind that offers it. The panel shows the button by itself.

`perform` changes nothing. It returns an outcome, and the system carries it out after checking that the action exists, is offered by that object and is available. An action that changes the world adds a kind of outcome that is handed to the game session. Discover is one example: it `discovers`, and the store reports `secret-found` to the session, which writes it into the journal and saves. Collect is another: it `requests: "gather"`, the session answers with a result, and the store puts that into words.

An action that needs an item, such as **Give**, returns the possible ones from `choices(context)`. The panel lays them out, and `perform(id, choice)` refuses anything that was not offered.

### Add an object

Describe it in `KINDS`, then add it in `createIslandObjects` or to the `objects` of `IslandScene`. The picker hands that whole list to `interaction.replace`, which refuses duplicate ids and unknown actions and keeps the selection as long as the selected object is still there. Do not take objects away and add them again: that closes the panel. Something with its own renderer calls `highlights.attachSurface(id, setGlow)` to receive the glow. Something that grows sets `base` and is resized with `pickScene.resize`. Something that walks sets `moves`, describes its shapes around the origin, and writes its position into `whereabouts` of the scene kit on every frame. The picker and the selection light follow it from there.

## Models

`src/game/assets/manifest.ts` lists every object. `url: null` means it is built in code by `src/components/game/models`.

To replace one with a GLB:

1. Export it in the units of the built-in model, with its origin on the ground and its front facing +Z.
2. Put it in `public/models` and set its `url` in the manifest.
3. Name a material `solid`, `canopy`, `grass`, `window`, `spirit` or `crafted` to use the shared version, with its wind or night glow. Shared materials take their colours from vertex colours. Any other name keeps the file's own material.

Files are cached and shared between copies. The built-in model shows while a file loads, and stays if the file is missing or broken. Meshopt compression works. Draco is off, because its decoder would be fetched from another server.

## Decisions

| Decision | Reason |
| --- | --- |
| TypeScript 6.0, not 7 | `eslint-config-next` requires a version below 6.1 |
| ESLint 9, not 10 | Chosen for compatibility with the Next.js plugin set. npm marks it as no longer supported, so revisit |
| Rapier, GSAP, Supabase and the Anthropic SDK not installed | Each is added with the first feature that uses it |
| Folders appear only with working code | The brief asks for no empty structure |

## Security

`/api/talk` is the only API route, and it is switched off by default (see Conversations). Its key is read from a server environment variable, lint rules keep `src/server` out of everything the browser loads, and `.env*` files are ignored by git, except for the empty `.env.example`.
