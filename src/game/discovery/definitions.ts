import { CREATURE_SPECIES, CREATURE_SPECIES_IDS, type CreatureSpeciesId } from "@/game/creatures/species";
import { RESOURCES } from "@/game/gathering/resources";
import { CHARACTERS } from "@/game/interaction/creatures";
import { type KindId, KINDS, type ObjectKind } from "@/game/interaction/kinds";
import { ITEM_CATEGORIES, type ItemId, ITEMS, itemOf, type Rarity } from "@/game/items/items";
import { GROWTH_STAGES, SPECIES_IDS, type SpeciesId } from "@/game/plants/species";

export const DISCOVERY_CATEGORIES = {
  creatures: "Creatures",
  plants: "Plants",
  nature: "Nature & Resources",
  secrets: "Island Secrets",
  memories: "Memories",
} as const;
export type DiscoveryCategory = keyof typeof DISCOVERY_CATEGORIES;

/** What is drawn on a page. The drawings are in components/overlays/journal/art.tsx. */
export interface Picture {
  of: PictureId;
  scene?: "night" | "rain";
}
export type PictureId =
  | ItemId | CreatureSpeciesId | SpeciesId
  | "lily-pads" | "round-tree" | "conifer" | "birch" | "bush" | "fern" | "rock" | "blossom-tree"
  | "cottage" | "garden" | "bridge" | "path-lantern" | "pond" | "stream" | "waterfall"
  | "waystone" | "silver-willow" | "fleece" | "friendship" | "door" | "ring" | "spring" | "rain" | "seasons" | "mystery";

export interface DiscoveryDefinition {
  /** Permanent: saves refer to it. A family and a name, such as "plant:poppy". */
  id: string;
  category: DiscoveryCategory;
  /** An entry has a page of its own. A note is written on the page of something else. */
  form: "entry" | "note";
  title: string;
  description: string;
  /** Shown before it is found. Must not give anything away. */
  hint: string;
  picture: Picture;
  /** Heading it is listed under. */
  group: string;
  rarity?: Rarity | undefined;
}

type Entry = Omit<DiscoveryDefinition, "id" | "category" | "form" | "group"> & { group?: string };

/* Creatures */

const CREATURE_PAGES: Record<CreatureSpeciesId, { hint: string; habitat: string }> = {
  mossling: { hint: "Something small and green is about by day, and stops at everything it passes.", habitat: "Mushroom patches and growing plants, with a tree to sleep under." },
  lumi: { hint: "A warm light moves about after dusk. It keeps its distance.", habitat: "The glowcaps, once it is dark." },
  puffkin: { hint: "Now and then something round hops through the flowers.", habitat: "Flower drifts and open grass." },
  dewdrop: { hint: "Somebody sleepy lives beside the water.", habitat: "The banks of the pond and the stream." },
  nimbling: { hint: "Out beyond the shore, something small and white is leaping.", habitat: "The grass of Moonrest, near the cloudberries." },
};
export const habitatNote = (species: CreatureSpeciesId) => CREATURE_PAGES[species].habitat;

/* Plants */

const PLANT_HINTS: Record<SpeciesId, string> = {
  moonbell: "Its leaves look brighter once the sun is down.",
  sunflower: "It grows tall, and knows where the sun is.",
  foxglove: "It would rather have clouds than full sun.",
  poppy: "It is quick to flower, and as quick to stop.",
  hydrangea: "A slow and leafy thing that is always thirsty.",
  starflower: "It does not grow on this island.",
  cloudberry: "Somebody light and white is very fond of it.",
};

/* Nature. The names and words are those of the objects themselves. */

const NATURE_GROUPS = {
  "Flowers": {
    daisy: "White, and all over the grass.",
    tulip: "Pink cups on straight stems.",
    lavender: "You may notice the scent first.",
    bluebell: "They bow a little when the wind passes.",
    "lily-pads": "It flowers without any soil in sight.",
  },
  "Mushrooms": {
    toadstool: "Bright and spotted, and fond of shade.",
    glowcap: "Easiest to find when the sun is gone.",
  },
  "Trees, stones and greenery": {
    "round-tree": "It gives the widest shade.",
    conifer: "Green all year, and dry underneath.",
    birch: "Pale bark, yellow leaves.",
    rock: "Older than the cottage by a long way.",
    reeds: "They keep their feet wet.",
    bush: "Low and dense, with something pink in between.",
    fern: "Soft, and close to the ground.",
    "silver-willow": "A curtain of leaves, somewhere else.",
  },
  "Magical things": {
    "blossom-tree": "It never seems to run out of petals.",
    waystone: "It leans near the shore, and seems to point at something.",
    moonstones: "They are cool even in the sun, wherever they are.",
  },
  "Places": {
    cottage: "Somebody lit the stove.",
    garden: "Neat rows behind a crooked fence.",
    bridge: "A way across.",
    lantern: "It shows the way home.",
    pond: "The stillest place on the island.",
    stream: "Follow it far enough and it runs out of island.",
    waterfall: "Where the water leaves.",
  },
} as const satisfies Record<string, Partial<Record<KindId, string>>>;

const KIND_PICTURES: Partial<Record<KindId, PictureId>> = { reeds: "reed", lantern: "path-lantern", "glowcap-ring": "ring", sprout: "moonbell", moonstones: "moonstone" };
const RARE_KINDS: Partial<Record<KindId, Rarity>> = { "blossom-tree": "rare", moonstones: "rare", waystone: "uncommon", "silver-willow": "uncommon", glowcap: "uncommon" };
const pictureOfKind = (kind: KindId) => KIND_PICTURES[kind] ?? (kind as PictureId);
/** Kinds that share a page with another. */
const SAME_PAGE: Partial<Record<KindId, KindId>> = { "glowcap-ring": "glowcap" };
/** The entry that tells about a kind of object. */
export const natureIdOf = (kind: KindId) => `nature:${SAME_PAGE[kind] ?? kind}`;

/* Island secrets */

/** What the Discover action reveals, by object. The words are those of the object itself. */
const HIDDEN: Record<string, Omit<Entry, "description"> & { kind: KindId }> = {
  "blossom-tree-1": { kind: "blossom-tree", title: "The lavender door", hint: "The oldest thing on the island has kept something to itself.", picture: { of: "door" }, rarity: "rare" },
  "glowcap-ring-1": { kind: "glowcap-ring", title: "The perfect circle", hint: "Out of sight of the cottage, something grows in an unusual way.", picture: { of: "ring" }, rarity: "rare" },
  stream: { kind: "stream", title: "Where the water begins", hint: "Everything that flows has to start somewhere.", picture: { of: "spring" }, rarity: "uncommon" },
  sprout: { kind: "sprout", title: "A light of its own", hint: "One small plant is not quite like the others.", picture: { of: "moonbell", scene: "night" }, rarity: "uncommon" },
  "waystone-1": { kind: "waystone", title: "The way to Moonrest", hint: "An old stone near the shore makes sense only to someone who knows the island well.", picture: { of: "waystone" }, rarity: "rare" },
  "silver-willow-1": { kind: "silver-willow", title: "Where the fleece comes from", hint: "Somebody has left something soft hanging in a tree.", picture: { of: "fleece" }, rarity: "uncommon" },
};

/** Things that look different after dark. The words are those of the object itself. */
const AFTER_DARK: Partial<Record<KindId, readonly [title: string, hint: string]>> = {
  cottage: ["The windows at night", "Home looks different at a late hour."],
  lantern: ["The lamps are lit", "Something along the path waits for dusk."],
  "blossom-tree": ["The violet crown", "Look up, on a clear night."],
  glowcap: ["Light in the grass", "Small things can be bright too."],
  "glowcap-ring": ["Where the light meets", "Go back to a hidden place when it is dark."],
  pond: ["The sky in the water", "Still water remembers what is above it."],
  moonstones: ["Moonlight, kept", "Some stones do not go dark with everything else."],
};

/** Moments that need the right creature or plant, at the right time. See events.ts for when they count. */
const MOMENTS = {
  "rain-dance": { title: "Splashing in the rain", description: "Everyone else ran for shelter. A Dewdrop stayed out and played in the puddles.", hint: "Not everybody minds bad weather.", picture: { of: "dewdrop", scene: "rain" }, rarity: "rare" },
  "light-dance": { title: "A dance of lights", description: "In the dark, a Lumi turned in slow circles and left a trail of sparks behind it.", hint: "On some nights, somebody dances.", picture: { of: "lumi", scene: "night" }, rarity: "uncommon" },
  "good-company": { title: "Good company", description: "Two of the neighbours stopped for each other. They had plenty to say, and none of it was about you.", hint: "They have lives of their own. Look closely when two of them meet.", picture: { of: "friendship" } },
  "late-flower": { title: "Open by moonlight", description: "Long after the other flowers had gone quiet, a moonbell stood open, with light gathered in its bells.", hint: "One flower keeps late hours.", picture: { of: "moonbell", scene: "night" }, rarity: "uncommon" },
  "moon-leap": { title: "Leaping at the moon", description: "In the middle of the night a Nimbling jumped as high as it could, came down slowly, and tried again.", hint: "Somebody very light would like to be up there.", picture: { of: "nimbling", scene: "night" }, rarity: "rare" },
} as const satisfies Record<string, Entry>;
export type MomentId = keyof typeof MOMENTS;

/* Memories. They happen once, and most name whom or what they were about: see pages.ts. */

const MEMORIES = {
  "first-creature": { title: "The first neighbour", description: "You met somebody who lives here.", hint: "Somebody would like to meet you.", picture: { of: "mossling" } },
  "first-gathering": { title: "The first handful", description: "You took something home from the island.", hint: "The island has more than it needs.", picture: { of: "daisy" } },
  "first-crafted": { title: "Made by hand", description: "You made something of your own.", hint: "A few branches and stones could become something.", picture: { of: "wooden-planter" } },
  "first-lantern": { title: "A light that never burns down", description: "You hung a glowcap from a crooked branch, and made your first mushroom lantern.", hint: "A light could be made without a flame.", picture: { of: "mushroom-lantern", scene: "night" }, rarity: "uncommon" },
  "first-decoration": { title: "Something of yours", description: "You gave something a place on the island.", hint: "There is room on the island for something of yours.", picture: { of: "flower-pot" } },
  "first-discovery": { title: "The first secret", description: "You found something that was hidden.", hint: "Not everything here can be seen at first glance.", picture: { of: "ring" }, rarity: "uncommon" },
  "first-rain": { title: "The first rain", description: "Clouds came in, and it rained on the island while you were there to see it.", hint: "The sky has not shown you everything.", picture: { of: "rain" } },
  "first-season": { title: "The seasons turn", description: "One season gave way to the next while you were looking after the island.", hint: "Nothing here stays the same for ever.", picture: { of: "seasons" }, rarity: "uncommon" },
  "first-gift": { title: "The first present", description: "You gave something away, and it was kept.", hint: "Something in your satchel would make somebody happy.", picture: { of: "daisy" }, group: "Friendship" },
  "first-favourite": { title: "Exactly the right thing", description: "You found out what somebody loves most.", hint: "Everyone loves one thing above all others.", picture: { of: "friendship" }, group: "Friendship", rarity: "uncommon" },
  "first-friend": { title: "A friend on the island", description: "Somebody began to look forward to seeing you.", hint: "It takes a few visits to be more than a visitor.", picture: { of: "friendship" }, group: "Friendship" },
  "dear-friend": { title: "A friend for good", description: "Somebody here would know you anywhere.", hint: "Some things only come with time.", picture: { of: "friendship" }, group: "Friendship", rarity: "rare" },
} as const satisfies Record<string, Entry>;
export type MemoryId = keyof typeof MEMORIES;

/* Putting them together */

/** Everything that can be gathered. */
const GATHERED_ITEMS = [...new Set(Object.values(RESOURCES).flatMap(({ yields }) => yields.map(({ item }) => item)))];
const CRAFTED_ITEMS = (Object.keys(ITEMS) as ItemId[]).filter((item) => itemOf(item).category === "crafted");

const LARGEST_FAMILY = 24;

function* define(): Generator<DiscoveryDefinition> {
  const note = (id: string, category: DiscoveryCategory, title: string, description: string, of: PictureId): DiscoveryDefinition => ({ id, category, form: "note", title, description, hint: "", picture: { of }, group: "" });

  for (const species of CREATURE_SPECIES_IDS) {
    const { label } = CREATURE_SPECIES[species];
    const { description, activities } = CHARACTERS[species];
    const { hint } = CREATURE_PAGES[species];
    const picture = { of: species };
    yield { id: `species:${species}`, category: "creatures", form: "entry", title: label, description, hint, picture, group: `${label}s` };
    // Which of them really live on an island is up to the island: see pages.ts.
    for (let i = 1; i <= LARGEST_FAMILY; i++) {
      yield { id: `creature:${species}-${i}`, category: "creatures", form: "entry", title: label, description, hint: "Somebody you have not met yet.", picture, group: `${label}s` };
      yield note(`favourite:${species}-${i}`, "creatures", "A favourite place", "", species);
      yield note(`befriended:${species}-${i}`, "creatures", "A friend", "", species);
    }
    for (const [activity, text] of Object.entries(activities)) yield note(`sighting:${species}.${activity}`, "creatures", activity, text, species);
  }

  for (const species of SPECIES_IDS) {
    const { name, description, stages }: ObjectKind = KINDS[species];
    yield { id: `plant:${species}`, category: "plants", form: "entry", title: name, description, hint: PLANT_HINTS[species], picture: { of: species }, group: "Growing here", rarity: species === "moonbell" || species === "starflower" ? "rare" : species === "cloudberry" ? "uncommon" : undefined };
    for (const stage of GROWTH_STAGES) yield note(`sighting:${species}.${stage}`, "plants", stage, stages![stage], species);
  }

  for (const [group, kinds] of Object.entries(NATURE_GROUPS)) {
    for (const [kind, hint] of Object.entries(kinds) as [KindId, string][]) {
      const { name, description } = KINDS[kind];
      yield { id: `nature:${kind}`, category: "nature", form: "entry", title: name, description, hint, picture: { of: pictureOfKind(kind) }, group, rarity: RARE_KINDS[kind] };
    }
    if (group === "Magical things") {
      const { name, description, rarity } = itemOf("moonbell-dew");
      yield { id: "nature:moonbell-dew", category: "nature", form: "entry", title: name, description, hint: "Grown leaves catch more than rain.", picture: { of: "moonbell-dew" }, group, rarity };
    }
  }
  for (const item of GATHERED_ITEMS) yield note(`collected:${item}`, "nature", itemOf(item).name, ITEM_CATEGORIES[itemOf(item).category], item);
  for (const item of CRAFTED_ITEMS) yield note(`made:${item}`, "memories", itemOf(item).name, itemOf(item).description, item);

  for (const [object, { kind, ...entry }] of Object.entries(HIDDEN)) yield { id: `secret:${object}`, category: "secrets", form: "entry", group: "Hidden things", description: (KINDS[kind] as ObjectKind).secret!, ...entry };
  for (const [kind, [title, hint]] of Object.entries(AFTER_DARK) as [KindId, readonly [string, string]][]) {
    yield { id: `night:${kind}`, category: "secrets", form: "entry", title, hint, description: (KINDS[kind] as ObjectKind).closer.night!, picture: { of: pictureOfKind(kind), scene: "night" }, group: "After dark" };
  }
  for (const [moment, entry] of Object.entries(MOMENTS)) yield { id: `moment:${moment}`, category: "secrets", form: "entry", group: "Rare moments", ...entry };
  for (const [memory, entry] of Object.entries(MEMORIES)) yield { id: `memory:${memory}`, category: "memories", form: "entry", group: "Firsts", ...entry };
}

/** Every discovery there is, in the order of the journal. See "Adding discoveries" in ARCHITECTURE.md. */
export const DISCOVERIES: readonly DiscoveryDefinition[] = [...define()];
const BY_ID = new Map(DISCOVERIES.map((definition) => [definition.id, definition]));

export const definitionOf = (id: string): DiscoveryDefinition | undefined => BY_ID.get(id);
export const isDiscoveryId = (id: string) => BY_ID.has(id);
