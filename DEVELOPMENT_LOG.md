# Development log

## 2026-12-26: M6.4, a second island

**Built**

- **Moonrest**, a small island beyond the blossom tree, visible from the first day on
- An old waystone that can be read by whoever knows three secrets of the island. Then floating stones rise and make a way across, for good
- A silver willow, moonstones, two new plants (starflower and cloudberry) and three **Nimblings**, a family of its own with manners, gifts, conversations and journal pages
- Three new materials, a moonstone lamp to make, four secrets, a milestone and a cover
- A button that takes the view there, with camera limits of its own
- Save version 7. No fields changed, but an older build would take the new species for damage

**Fixed along the way**

- When the way opened, the panel closed before the secret could be read. The objects of the scene were taken away and added again, and the selection went with them. They are replaced in one step now, and the selection stays
- Something found in the instant after the journal was closed with Escape could count as read already. It showed once in a full test run, under load. The journal now reacts to the key itself. The test then passed 10 times out of 10
- One bush and one rock moved a little to keep the way free. This also applies to islands that already exist

**Checked**

- Type check, lint and production build pass
- 576 unit tests and 71 browser tests pass
- Looked at in Edge by day and by night, on a desktop and in a phone-sized window, with a copy of an older island
- A finished picture takes 65 draw calls instead of 55, and about 15% more triangles

**Not checked**

- Frame times could not be compared. Other programs were using the graphics card, and the numbers jumped by a factor of five for the same build

## 2026-12-26: M6.3, conversations

**Built**

- **Talk**, for every creature that is awake. It answers in the manner of its family, about things that really happened: visits, gifts, friends, its favourite place, the weather and the time of day
- Written replies for everything, so conversations are complete without a connection or a key
- An optional server route for free conversation with Claude, in the player's own words. It is off until someone sets both a switch and a key on the server
- The route accepts only checked facts, returns only a short line of plain text, and has limits per visitor and per day. Nothing that is said can change the island
- Conversations are not saved, so the save version stays at 6

**Fixed along the way**

- The second line of a conversation crashed in Edge, where `scrollTo` returns a promise that was mistaken for a cleanup function.
- The questions were too long for small phones. They are short topics now.

**Checked**

- Type check, lint and production build pass, and the files sent to the browser contain no server code
- 544 unit tests and 69 browser tests pass. One browser test gave a Lumi 25 seconds to reach its hiding place. It needs up to 29 on 3 of 100 measured islands, so the test now waits longer. It then passed 6 times out of 6 on its own. While the type check and unit tests ran beside it, 2 of 6 runs failed because the island was not drawn within 15 seconds, so browser tests should run alone

**Not checked**

- Free conversation was only tested with stand-ins for the model. No key was used, and no request has ever been sent to Claude

## 2026-12-25: M6.2, memory and friendship

**Built**

- Creatures remember visits and gifts, and warm to the player at their own pace. Nothing is ever lost by staying away
- **Give a gift**, with the satchel laid out in the panel. Actions can now ask for a choice first
- A favourite gift for every creature, and thanks in the manner of each family
- Friendships among the creatures, which form by themselves and change who they seek out
- Shy creatures that stay once they trust the player, and good friends that celebrate
- Hearts in the panel, a friendship section on every creature's page, four memories, a rare moment, a milestone and a cover
- Save version 6 with a migration

**Tuned by measuring**

- With equal chances everyone ended up friends with everyone after about 20 days. Pairs now differ in how well they suit each other: after 8 days there are 4 to 6 friendships, after 24 days 10 to 15, and 4 or 5 of them are inseparable
- A simulated day still takes about 15 ms, so 8 hours away still open without a noticeable wait

**Checked**

- Type check, lint and production build pass
- 498 unit tests and 62 browser tests pass. One browser test still expected 13 secrets instead of 14, and was corrected and run again
- Islands from versions 1 to 5 open and keep everything

**Measured** (production build, 1920 × 1080, Edge, Intel UHD Graphics, two runs, eleven creatures, 15 decorations, clear night, frame limit off)

Another program was using the graphics chip, so the two runs differ widely: 32 to 130 FPS on Low and 62 to 116 FPS on High. They are too uneven to compare with M6.1. This part changed no drawing code, and a simulated day costs about 15 ms.

## 2026-12-24: M6.1, the discovery journal

**Built**

- A registry of everything that can be found, with one function that turns events into discoveries
- An illustrated journal in five sections, with search, filters, hints, unread marks and empty states
- Six milestones with rewards: three drawings, two covers, a recipe with a new reading stand, and fireflies
- Save version 5 with migrations from versions 1 to 4. What an older island can prove is written into its journal, marked as earlier

**Fixed along the way**

- On tablets the last bookmark covered the close button.
- Turning pages stuttered, with frames of up to 100 ms. Every shadow used a colour filter, and the page turned by a fraction of a degree. Flat colours and a plain slide brought most turns back to 56 to 60 FPS.
- A secret reported for an object without one was remembered as "the first secret".
- A browser test for placing things gave up on some random islands. It now tries more spots.

**Checked**

- Type check, lint and production build pass
- 465 unit tests and 58 browser tests pass
- A copy of a real version 4 island was converted, and everything else in it stayed identical

**Measured** (production build, 1920 × 1080, Edge, Intel UHD Graphics, 3 seconds each, two runs, eleven creatures, 15 decorations with fireflies, clear night, frame limit off)

| Detail | M6.1, with fireflies | M5, by day, without |
| --- | --- | --- |
| Low | 113 to 117 FPS | 101 to 120 FPS |
| High | 92 to 95 FPS | 94 to 99 FPS |

With the normal frame limit it holds 60 FPS, also with the journal open. Turning a page shows single frames of 17 to 67 ms. The journal opens in about half a second the first time, and is loaded only then.

## 2026-12-24: M5, inventory, gathering and crafting

**Built**

- 27 items in six categories, a satchel with 30 pockets, and a drawn picture for every item
- Collect and Gather on 18 kinds of objects, through the existing panel. Everything grows back
- 12 recipes in five groups, two of them unlocked by discoveries
- Placement with a preview, rotation and clear reasons, plus putting things back
- 12 models that creatures walk around, some of which light up at night
- Save version 4 with migrations from versions 1, 2 and 3

**Fixed along the way**

- The rules for coast and slope were so strict that most of the front meadow was refused.
- After placing one of several pieces, the preview stayed on the same, now occupied, spot. It moves to the nearest free one.
- The moon orb was so bright at night that it lost its shape.
- An older browser test compared brightness before the picture had settled, and failed now and then on a busy machine.

**Checked**

- Type check, lint and production build pass
- 408 unit tests and 45 browser tests pass
- A test gathers everything needed for all 12 recipes on a real island
- A test lets all creatures live for 2,000 ticks among placed things. None walks through one

**Measured** (production build, 1920 × 1080, Edge, Intel UHD Graphics, 4 seconds each, all eleven creatures, sunny, frame limit off, two runs)

| Detail | Nothing placed | 15 placed, every kind | Draw calls |
| --- | --- | --- | --- |
| Low | 126 to 129 FPS | 101 to 120 FPS | 55, then 67 |
| High | 104 to 105 FPS | 94 to 99 FPS | 56, then 69 |

With the normal frame limit it holds 60 FPS, also in rain, with the satchel open and while the preview follows the mouse. Placing something costs one frame of about 50 ms, because the walking map is worked out again. Catching up on 8 hours takes about 0.6 seconds, with or without decorations.

## 2026-12-24: M4, the living creatures

**Built**

- Four species with their own routines, tastes and ways of moving, driven by a state machine without any AI service
- Walking map, places to visit and routes around obstacles and over the bridge
- Models with moving parts, moods that fade into each other, and marks above their heads
- Meeting, inspecting and discovering creatures through the existing panel
- Save version 3 with a migration from versions 1 and 2

**Fixed along the way**

- A creature stopped at the edge of the walking map was moved to the nearest free square in one jump. It now walks there.
- Two creatures could stop almost on top of each other after a meeting.
- A Dewdrop slept on the bridge and blocked it. Nobody settles there any more.
- Fur and moss grew over the faces, and one Puffkin never opened its eyes.

**Checked**

- Type check, lint and production build pass
- 225 unit tests and 34 browser tests pass
- Printed diaries of several days, and compared picture sequences by day, at night and in rain

**Measured** (production build, 1920 × 1080, Edge, Intel UHD Graphics, 4 seconds each, all eleven creatures, frame limit off)

| Detail | Sunny | Rainy | Draw calls |
| --- | --- | --- | --- |
| Low | 157 FPS | 142 FPS | 55 to 56 |
| High | 114 FPS | 97 FPS | 56 to 58 |

With the normal frame limit it holds 60 FPS on both, in rain. Catching up on 8 hours takes about 0.4 seconds, up from 20 ms, and happens once, before the island appears.

## 2026-12-24: M3, living world simulation

**Built**

- Weather, seasons, a combined environment, and plants with water, health and five stages of growth
- Five species and 14 plants, each species drawn in one call
- Rain, pond rings, wet ground, stronger wind, clouded light and seasonal leaves
- Save version 2 with weather, plants and lasting discoveries, and a migration from version 1

**Fixed along the way**

- The pond, stream and waterfall had stood still since M1, and the selection light since M2. React Three Fiber had copied their clock.
- The first young plants could not be seen in the grass. They now have clearings, larger seedlings and fuller leaves in a deeper green than the grass.
- The rain was culled because its streaks faced away from the camera.

**Checked**

- Type check, lint and production build pass
- 175 unit tests and 27 browser tests pass
- Simulated a year on six islands to balance growth, rain and drought

**Measured** (production build, 1920 × 1080, Edge, Intel UHD Graphics, 4 seconds each, every plant in flower, frame limit off)

| Detail | Sunny | Rainy | Draw calls |
| --- | --- | --- | --- |
| Low | 170 FPS | 160 FPS | 49 to 50 |
| High | 131 FPS | 125 FPS | 50 to 51 |

With the normal frame limit it holds 60 FPS on both, in rain. Catching up on 8 hours takes about 20 ms.

## 2026-12-24: M2, object interaction

**Built**

- Interaction system with registered objects, hovering, selection and a validated action registry
- 24 kinds of object, with Inspect everywhere and Discover on four of them
- Picking by raycast against simple shapes, hover glow in the shared materials, a ribbon of light around the selection
- Inspection panel for desktop, tablet and phone

**Fixed along the way**

- The first selection light was hidden by grass and too pale to see by day.
- The panel cut off its buttons on phones held sideways.

**Checked**

- Type check, lint and production build pass
- 118 unit tests and 19 browser tests pass
- Clicked a grid of 480 points across the opening view and compared each hit with the picture

**Measured** (production build, 1920 × 1080, Edge, Intel UHD Graphics, 4 seconds each, frame limit off)

| Detail | Pointer still | Pointer sweeping | Draw calls | With a selection |
| --- | --- | --- | --- | --- |
| Low | 173 FPS | 173 FPS | 48 | 49 |
| High | 139 FPS | 136 FPS | 49 | 50 |

With the normal frame limit it holds 60 FPS on both.

## 2026-12-23: M1, the first island

**Built**

- Floating island with hills, rocky underside, footpath, pond, stream and waterfall
- Cottage with garden, four kinds of tree, flowers, mushrooms, lanterns, bridge, drifting petals and smoke
- Orbit camera with zoom, panning, keyboard control, limits and a "Reset view" button
- Model manifest and GLB loading, with one real GLB (the lantern) and built-in fallbacks

**Fixed along the way**

- "Reset view" ended at the wrong angle after zooming in close. A browser test found it.
- Resizing the window threw away the player's view.
- The island was cropped at both sides on phones.
- Water turned brown at sunset, chimney smoke looked like solid balls, and the sun was cut off at noon.

**Checked**

- Type check, lint and production build pass
- 82 unit tests and 12 browser tests pass
- Looked over in Edge at dawn, noon, dusk and night, from all sides, at every detail level, with several seeds, and in a phone-sized window

**Measured** (production build, 1920 × 1080 at pixel ratio 1, Edge, Intel UHD Graphics, 4 to 5 seconds per level)

| Detail | FPS | FPS without the frame limit | Slowest 5% of frames | Draw calls per frame |
| --- | --- | --- | --- | --- |
| Low | 56 | 148 | 18.3 ms | 48 |
| Medium | 56 | not measured | 18.2 ms | 50 |
| High | 56 | 115 | 18.4 ms | 50 |

An empty page reached 55 to 57 FPS in the same browser, so 56 is the limit of the test setup and not of the island.

## 2026-12-23: M0, foundation and architecture

Started from an empty folder.

**Built**

- Next.js, strict TypeScript, Tailwind, ESLint, Vitest and Playwright
- Deterministic tick engine with capped offline progression, world clock and seeded randomness
- IndexedDB saves with versions, migrations, a backup slot and quarantine
- Game session with autosave
- Title screen, HUD, arrival messages, settings, and starting over with confirmation
- Test islet with a full day and night cycle, instanced grass and three detail levels

**Fixed along the way**

- Tone mapping made sunset and night almost black. It is now off, with softer ambient light.
- The noon sun and midnight moon were cut off by the top of the screen.
- Browser tests ignore console errors from scripts injected by antivirus software.

**Checked**

- Type check, lint and production build pass
- 48 unit tests and 7 browser tests pass

**Measured** (production build, 1280 × 720 at pixel ratio 1, Edge, Intel UHD Graphics, 5 seconds per level)

| Detail | FPS | Slowest 5% of frames | Draw calls per frame |
| --- | --- | --- | --- |
| Low | 60 | 16.9 ms | 10 |
| Medium | 60 | 17.0 ms | 15 |
| High | 60 | 16.9 ms | 15 |

60 FPS is the display limit here, so these numbers do not show how much headroom is left for M1.
