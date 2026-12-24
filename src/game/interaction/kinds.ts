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
} as const;
export type Category = keyof typeof CATEGORIES;

/** What the player can learn about one sort of object. Shared by every object of that kind. */
export interface ObjectKind {
  name: string;
  category: Category;
  description: string;
  actions: readonly ActionId[];
  /** What a closer look shows, by day and, where it differs, after dark. */
  closer: { day: string; night?: string };
  /** Something hidden, revealed by the Discover action. */
  secret?: string;
}

const LOOK = ["inspect"] as const;
const LOOK_AND_DISCOVER = ["inspect", "discover"] as const;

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
    actions: LOOK_AND_DISCOVER,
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
    actions: LOOK,
    closer: { day: "The leaves shift in clumps whenever a gust crosses the island." },
  },
  conifer: {
    name: "Fir",
    category: "tree",
    description: "A tall evergreen, layered like a skirt.",
    actions: LOOK,
    closer: { day: "Its lowest branches almost touch the ground, and it is dark and dry underneath." },
  },
  birch: {
    name: "Golden birch",
    category: "tree",
    description: "A slender tree with pale bark and yellow leaves.",
    actions: LOOK,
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
    actions: LOOK,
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
    actions: LOOK,
    closer: { day: "White petals around a yellow button, all leaning a little with the wind." },
  },
  tulip: {
    name: "Rose tulips",
    category: "flower",
    description: "Pink cups on straight green stems.",
    actions: LOOK,
    closer: { day: "The petals are still folded into neat cups." },
  },
  lavender: {
    name: "Lavender",
    category: "flower",
    description: "Slim purple spikes growing close together.",
    actions: LOOK,
    closer: { day: "Each spike is a stack of tiny flowers." },
  },
  bluebell: {
    name: "Bluebells",
    category: "flower",
    description: "Nodding blue bells on curved stems.",
    actions: LOOK,
    closer: { day: "The stems bow under the weight of their bells." },
  },
  toadstool: {
    name: "Red toadstools",
    category: "mushroom",
    description: "Spotted caps that like the shade.",
    actions: LOOK,
    closer: { day: "Pale spots on a red cap. Best admired from here." },
  },
  glowcap: {
    name: "Glowcaps",
    category: "mushroom",
    description: "Pale lilac mushrooms with a faint shine.",
    actions: LOOK,
    closer: { day: "You can only just see the glow in daylight.", night: "They light up the grass around their stems." },
  },
  "glowcap-ring": {
    name: "Glowcap ring",
    category: "mushroom",
    description: "Glowcaps, growing in what looks like a pattern.",
    actions: LOOK_AND_DISCOVER,
    closer: { day: "They are the same kind that grows near the blossom tree.", night: "Their light meets in the middle." },
    secret: "Nine glowcaps in an almost perfect circle, hidden behind the hill. This is no accident.",
  },
  rock: {
    name: "Mossy rock",
    category: "stone",
    description: "A weathered stone with a cap of moss.",
    actions: LOOK,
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
    name: "Young sprout",
    category: "curiosity",
    description: "A single stem with two leaves and a closed bud.",
    actions: LOOK_AND_DISCOVER,
    closer: { day: "The bud is shut tight." },
    secret: "The bud gives off a faint light of its own. Nothing else on the island looks like it.",
  },
} as const satisfies Record<string, ObjectKind>;

export type KindId = keyof typeof KINDS;
