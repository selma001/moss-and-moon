import type { Activity } from "@/game/creatures/species";
import type { GrowthStage } from "@/game/plants/species";
import { SECRETS_TO_READ } from "@/game/terrain/moonrest";
import type { ActionId } from "./actions";

export const CATEGORIES = {
  home: "Home",
  tree: "Tree",
  water: "Water",
  stone: "Stone",
  flower: "Flower",
  mushroom: "Mushroom",
  greenery: "Greenery",
  curiosity: "Curiosity",
  creature: "Creature",
  decoration: "Made by you",
} as const;
export type Category = keyof typeof CATEGORIES;

/** What the player can learn about one sort of object. Shared by every object of that kind. */
export interface ObjectKind {
  name: string;
  category: Category;
  /** Shown instead of the category, for things with a name of their own. */
  label?: string;
  description: string;
  actions: readonly ActionId[];
  /** What a closer look shows, by day and, where it differs, after dark. */
  closer: { day: string; night?: string };
  /** What a closer look shows at each stage of growth, for living plants. */
  stages?: Record<GrowthStage, string>;
  /** What a closer look shows a creature doing. */
  activities?: Partial<Record<Activity, string>>;
  /** Something hidden, revealed by the Discover action. */
  secret?: string;
  /** How many other secrets one has to know before this one makes sense. */
  secretAfter?: number;
}

const LOOK = ["inspect"] as const;
const LOOK_AND_DISCOVER = ["inspect", "discover"] as const;
/** For things that can be gathered from. What they give is in gathering/resources.ts. */
const COLLECT = ["collect", "inspect"] as const;
const GATHER = ["gather", "inspect"] as const;
const COLLECT_AND_DISCOVER = ["collect", "inspect", "discover"] as const;

const MOONBELL = {
  seed: "A pale seed that glints in the soil.",
  sprout: "Two small leaves. They look brighter once the sun is down.",
  young: "A slender stem with silvery leaves.",
  mature: "The bud is shut tight.",
  flowering: "The bells are open, and light gathers inside them.",
};

/** Every text here describes something that is really in the scene. */
export const KINDS = {
  cottage: {
    name: "Moss cottage",
    category: "home",
    description: "A small timber house with a red shingle roof.",
    actions: LOOK,
    closer: {
      day: "Moss has crept in between the shingles, and smoke curls from the stone chimney.",
      night: "The windows glow, and warm light spills over the doorstep.",
    },
  },
  garden: {
    name: "Kitchen garden",
    category: "home",
    description: "A few neat rows behind a crooked picket fence.",
    actions: LOOK,
    closer: { day: "Pumpkins and round cabbages, tucked into dark soil." },
  },
  bridge: {
    name: "Footbridge",
    category: "home",
    description: "An arched wooden bridge over the stream.",
    actions: LOOK,
    closer: { day: "The planks are uneven and worn. The path to the blossom tree crosses here." },
  },
  lantern: {
    name: "Path lantern",
    category: "home",
    description: "One of three lamps that mark the footpath.",
    actions: LOOK,
    closer: {
      day: "A little green roof keeps the rain off the glass.",
      night: "The glass is bright now. The next lamp is just in sight.",
    },
  },
  "blossom-tree": {
    name: "Old blossom tree",
    category: "tree",
    description: "The oldest thing on the island. It never seems to run out of petals.",
    actions: COLLECT_AND_DISCOVER,
    closer: {
      day: "Small seed-lights hang on threads below the crown.",
      night: "The seed-lights are awake, and the underside of the crown glows violet.",
    },
    secret: "There is a tiny lavender door between the roots, with a doorstep and a lit window. Somebody lives here.",
  },
  "round-tree": {
    name: "Broadleaf",
    category: "tree",
    description: "A sturdy tree with a deep, rounded crown.",
    actions: GATHER,
    closer: { day: "The leaves shift in clumps whenever a gust crosses the island." },
  },
  conifer: {
    name: "Fir",
    category: "tree",
    description: "A tall evergreen, layered like a skirt.",
    actions: GATHER,
    closer: { day: "Its lowest branches almost touch the ground, and it is dark and dry underneath." },
  },
  birch: {
    name: "Golden birch",
    category: "tree",
    description: "A slender tree with pale bark and yellow leaves.",
    actions: GATHER,
    closer: { day: "Dark marks ring the pale trunk." },
  },
  bush: {
    name: "Bramble bush",
    category: "greenery",
    description: "A low, dense bush dotted with berries.",
    actions: LOOK,
    closer: { day: "Small pink berries sit between the leaves." },
  },
  fern: {
    name: "Ferns",
    category: "greenery",
    description: "Soft fronds in the shade of the trees.",
    actions: LOOK,
    closer: { day: "The fronds lie low and overlap, so the ground below stays hidden." },
  },
  reeds: {
    name: "Reeds",
    category: "greenery",
    description: "Bulrushes standing at the edge of the pond.",
    actions: GATHER,
    closer: { day: "Brown velvet heads nod on long stems." },
  },
  "lily-pads": {
    name: "Lily pads",
    category: "flower",
    description: "Round leaves resting on the pond.",
    actions: LOOK,
    closer: { day: "Pink water lilies have opened on the two largest pads." },
  },
  daisy: {
    name: "Daisies",
    category: "flower",
    description: "A drift of white daisies in the grass.",
    actions: COLLECT,
    closer: { day: "White petals around a yellow button, all leaning a little with the wind." },
  },
  tulip: {
    name: "Rose tulips",
    category: "flower",
    description: "Pink cups on straight green stems.",
    actions: COLLECT,
    closer: { day: "The petals are still folded into neat cups." },
  },
  lavender: {
    name: "Lavender",
    category: "flower",
    description: "Slim purple spikes growing close together.",
    actions: COLLECT,
    closer: { day: "Each spike is a stack of tiny flowers." },
  },
  bluebell: {
    name: "Bluebells",
    category: "flower",
    description: "Nodding blue bells on curved stems.",
    actions: COLLECT,
    closer: { day: "The stems bow under the weight of their bells." },
  },
  toadstool: {
    name: "Red toadstools",
    category: "mushroom",
    description: "Spotted caps that like the shade.",
    actions: COLLECT,
    closer: { day: "Pale spots on a red cap. Best admired from here." },
  },
  glowcap: {
    name: "Glowcaps",
    category: "mushroom",
    description: "Pale lilac mushrooms with a faint shine.",
    actions: COLLECT,
    closer: { day: "You can only just see the glow in daylight.", night: "They light up the grass around their stems." },
  },
  "glowcap-ring": {
    name: "Glowcap ring",
    category: "mushroom",
    description: "Glowcaps, growing in what looks like a pattern.",
    actions: COLLECT_AND_DISCOVER,
    closer: { day: "They are the same kind that grows near the blossom tree.", night: "Their light meets in the middle." },
    secret: "Nine glowcaps in an almost perfect circle, hidden behind the hill. This is no accident.",
  },
  rock: {
    name: "Mossy rock",
    category: "stone",
    description: "A weathered stone with a cap of moss.",
    actions: GATHER,
    closer: { day: "The moss only grows on the top, where the light falls." },
  },
  pond: {
    name: "Lily pond",
    category: "water",
    description: "Clear, shallow water between low banks.",
    actions: LOOK,
    closer: { day: "Slow rings drift out towards the banks.", night: "The water has taken on the colour of the night sky." },
  },
  stream: {
    name: "Stream",
    category: "water",
    description: "It runs from the hill to the pond, then on to the coast.",
    actions: LOOK_AND_DISCOVER,
    closer: { day: "Pale streaks show how quickly it moves." },
    secret: "It rises among three stones below the blossom tree. There is no other water up there, only the tree’s roots.",
  },
  waterfall: {
    name: "Waterfall",
    category: "water",
    description: "The stream leaves the island here.",
    actions: LOOK,
    closer: { day: "It thins into mist long before it could land on anything." },
  },
  sprout: {
    name: "Moonbell",
    category: "curiosity",
    description: "It does most of its growing after dark.",
    actions: COLLECT_AND_DISCOVER,
    closer: { day: "Its leaves are cool to the touch." },
    stages: MOONBELL,
    secret: "It gives off a faint light of its own. Nothing else on the island grows quite like it.",
  },
  moonbell: {
    name: "Moonbell",
    category: "curiosity",
    description: "It does most of its growing after dark.",
    actions: COLLECT,
    closer: { day: "Its leaves are cool to the touch." },
    stages: MOONBELL,
  },
  sunflower: {
    name: "Sunflower",
    category: "flower",
    description: "Fond of warm days and open sky. Drinks a lot.",
    actions: COLLECT,
    closer: { day: "The stem is thick and a little bristly." },
    stages: {
      seed: "A striped seed, pressed into a small mound of soil.",
      sprout: "Two round leaves on a pale stem.",
      young: "Broad leaves, one above the other, on a stem that gets taller every sunny day.",
      mature: "A fat green bud sits at the top.",
      flowering: "A wide golden face, packed with seeds in the middle.",
    },
  },
  foxglove: {
    name: "Foxglove",
    category: "flower",
    description: "Happiest under clouds or in half shade.",
    actions: COLLECT,
    closer: { day: "The leaves are soft and slightly furry." },
    stages: {
      seed: "A few seeds as fine as dust, on a small mound of soil.",
      sprout: "Two small leaves, held close to the ground.",
      young: "A rosette of soft leaves with a spire starting to rise from it.",
      mature: "Closed buds line the spire from bottom to top.",
      flowering: "Speckled bells hang along the spire.",
    },
  },
  poppy: {
    name: "Poppy",
    category: "flower",
    description: "Grows fast, flowers briefly, and hardly minds dry soil.",
    actions: COLLECT,
    closer: { day: "The stems are thin and covered in fine hairs." },
    stages: {
      seed: "A tiny dark seed on a small mound of soil.",
      sprout: "Two leaves, no bigger than a fingernail.",
      young: "Feathery leaves and thin, bending stems.",
      mature: "The buds hang their heads, still closed.",
      flowering: "Papery coral petals around a dark centre.",
    },
  },
  hydrangea: {
    name: "Hydrangea",
    category: "flower",
    description: "A slow, leafy bush that needs plenty of water.",
    actions: LOOK,
    closer: { day: "The leaves are big, with toothed edges." },
    stages: {
      seed: "Fine seeds on a small mound of damp soil.",
      sprout: "Two leaves, already a deep green.",
      young: "A low cushion of leaves, filling out slowly.",
      mature: "Tight green clusters sit between the leaves.",
      flowering: "Round clusters of small flowers, blue on one side and lilac on the other.",
    },
  },
  waystone: {
    name: "Old waystone",
    category: "curiosity",
    description: "A leaning stone near the shore. It seems to point at something out there.",
    actions: LOOK_AND_DISCOVER,
    closer: { day: "Worn pictures are cut into it: a door, a ring, a spring and a small light. Whoever knows three of them could follow the rest." },
    secret: "You know these pictures now, and the rest falls into place. It is a map to Moonrest, the little island beyond the shore. Out there, stones are rising into the air, one after another.",
    secretAfter: SECRETS_TO_READ,
  },
  "silver-willow": {
    name: "Silver willow",
    category: "tree",
    description: "The only tree on Moonrest. Its branches hang down like a curtain.",
    actions: ["gather", "inspect", "discover"],
    closer: { day: "The leaves are green on top and silver underneath.", night: "The leaves have gone quite silver, and hardly make a sound." },
    secret: "Tufts of soft white fleece are caught in the lowest branches, all at the same height. This is where the Nimblings scratch their backs.",
  },
  moonstones: {
    name: "Moonstones",
    category: "stone",
    description: "Pale crystals, leaning together in the grass.",
    actions: GATHER,
    closer: { day: "They are milky, and cool even in the sun.", night: "Each one holds a little light, as if the moon had been poured into it." },
  },
  starflower: {
    name: "Starflower",
    category: "curiosity",
    description: "It grows only on Moonrest, and opens wide after dark.",
    actions: COLLECT,
    closer: { day: "The leaves have a dusting of silver." },
    stages: {
      seed: "A seed with five tiny points, on a small mound of soil.",
      sprout: "Two narrow leaves with silver edges.",
      young: "A tuft of narrow leaves, with thin stems between them.",
      mature: "The buds are folded into points, like paper.",
      flowering: "Five pale petals make a star, with a warm light in the middle.",
    },
  },
  cloudberry: {
    name: "Cloudberry",
    category: "greenery",
    description: "A low plant that likes the cool air of Moonrest. Nimblings love it.",
    actions: COLLECT,
    closer: { day: "The leaves are crinkled and soft at the edges." },
    stages: {
      seed: "A pip on a small mound of soil.",
      sprout: "Two round leaves, close to the ground.",
      young: "A cushion of crinkled leaves, getting wider.",
      mature: "Small green buds stand above the leaves.",
      flowering: "White blossoms and pale gold berries, side by side on the same plant.",
    },
  },
} as const satisfies Record<string, ObjectKind>;

export type KindId = keyof typeof KINDS;
