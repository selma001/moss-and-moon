# Game design

**Quality over quantity. Immersion over complexity. A living world over a collection of features.**

Discovery, atmosphere and creative freedom come first. Nothing punishes the player for being away.

## Working now

- Each island has a seed that decides its name, shape and grass.
- A day lasts 24 real minutes. A new island begins at 7:00 on day 1.
- Dawn starts at 5:00, day at 7:30, dusk at 17:30 and night at 20:00.
- The island lives on while the game is closed, for up to 8 real hours per absence.

### Looking closer

- Things on the island glow softly under the pointer. Clicking one circles it with light and opens a small panel.
- Flowers, ferns and mushrooms that grow together are one object. Nobody should have to aim at a single daisy.
- **Inspect** says what a closer look shows. Some answers change after dark.
- **Discover** appears only where something is hidden. It reveals a thing that is really there to be found.
- Texts describe what the player can see. They never hint at features that do not exist yet.
- Discoveries last until the player leaves the island screen. Whether they should be saved is open.

## Look

Main colours: sage `#A8C69F`, moss `#668C70`, cream `#E9C9A8`, blossom `#E8AFAF`, lavender `#B9A8D9`.
Atmosphere: forest `#293C39`, moonlight `#758CA6`, sunlight `#F4D9A6`, dream `#D8C6E9`.
Panels use parchment `#F8ECDD`, a lighter tint of cream that keeps text readable.

- Highlights are warm light: a glow and a ribbon of light on the ground. No outlines, no floating labels.
- Rounded, faceted low-poly shapes with matte surfaces.
- Night tints the pastels. It never blacks them out.
- Headings use Averia Serif Libre, body text Nunito Sans.
- Interface text is plain and warm. It says what happened and what the player can do.

## Planned

- **World (M1):** meadow, cottage, pond, stream, trees, flowers, glowing mushrooms, one magical tree, hidden discoveries.
- **Plants (M3):** growth depends on species, water, light and weather.
- **Creatures (M4):** Mosslings are curious, Lumis are shy and nocturnal, Puffkins love to jump, Dewdrops doze near water. State machines drive them, never an LLM.
- **Items (M5):** seeds, flowers, wood, stones, mushrooms, special resources, crafting and placement.
- **AI (M6):** dialogue, optional quests and descriptions, always with a built-in fallback.
