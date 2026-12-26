import type { Creature } from "@/game/creatures/creature";
import { type Activity, CREATURE_SPECIES, type CreatureSpeciesId, type Personality, type SpotKind } from "@/game/creatures/species";
import { type KindId, KINDS, type ObjectKind } from "./kinds";
import { circle, type WorldObject } from "./objects";

interface Character {
  description: string;
  closer: string;
  activities: Partial<Record<Activity, string>>;
}

/** Every text describes something the creature really does. */
export const CHARACTERS: Record<CreatureSpeciesId, Character> = {
  mossling: {
    description: "Curious and gentle. It stops for every mushroom, flower and odd stone.",
    closer: "Moss covers it from head to toe, and two leaves sprout from the top of its head.",
    activities: {
      "looking-around": "It turns its head this way and that, deciding where to go.",
      noticing: "Something has caught its eye.",
      studying: "It leans in close, tilting its head to see better.",
      exploring: "It is off to see another part of the island.",
      sheltering: "It has tucked itself under the branches to wait out the rain.",
      sleeping: "Curled up, it could pass for a mossy stone.",
      greeting: "It looks up, just as curious about you.",
      tumbling: "It rolls about in the grass, for no reason at all.",
    },
  },
  lumi: {
    description: "Shy and peaceful. It wakes at dusk and drifts between the glowcaps.",
    closer: "It never quite touches the ground, and a warm light shines inside it.",
    activities: {
      glowing: "Its light swells and fades, as if it were answering the glow in front of it.",
      dancing: "It turns in slow circles, trailing sparks.",
      hiding: "It is keeping very still, and hoping you will look somewhere else.",
      fleeing: "It would rather not be watched, and is slipping away.",
      sleeping: "Its light is down to a flicker. It will be up again at dusk.",
      resting: "It hangs in the air, dim and quiet.",
      greeting: "It has met someone, and its light grows a little warmer.",
    },
  },
  puffkin: {
    description: "Playful and friendly. It hops from game to game and naps in between.",
    closer: "It is mostly fluff, with two soft ears and a round tail.",
    activities: {
      bouncing: "It bounces on the spot, ears flapping, clearly delighted.",
      sniffing: "Its nose twitches as it takes in the smell.",
      resting: "It is catching its breath before the next game.",
      sheltering: "Wet fluff is no fun, so it waits here for the rain to pass.",
      sleeping: "A ball of fluff that rises and falls very slowly.",
      greeting: "It is thrilled to see you. It is thrilled to see everyone.",
      strolling: "It cannot walk without hopping.",
    },
  },
  dewdrop: {
    description: "Sleepy and affectionate. It is never far from the water.",
    closer: "It is as smooth as a raindrop, and cool to be near.",
    activities: {
      splashing: "It pats the water and watches the drops fall.",
      resting: "Its eyes keep closing. The sound of the water seems to help.",
      sleeping: "Sound asleep beside the water.",
      greeting: "It leans towards you with a slow, sleepy blink.",
      "heading-over": "It is in no hurry whatsoever.",
      studying: "It has wandered off to look at something, though it will not stay long.",
    },
  },
  nimbling: {
    description: "Dreamy and light. It grazes on Moonrest, and dozes off when the sun is high.",
    closer: "It looks like a very small lamb made of cloud. When you breathe out, it wobbles.",
    activities: {
      sniffing: "It nibbles at the edge of a leaf, and looks as if it is thinking of something else.",
      glowing: "It has settled in front of the light, and its fleece is shining back.",
      bouncing: "It leaps, hangs in the air for a moment, and comes down without a sound.",
      strolling: "Every step takes it a little too far off the ground.",
      sleeping: "It has dozed off in the daylight, round as a cloud.",
      resting: "It has sat down in the grass, and looks like a patch of mist.",
      sheltering: "Rain makes it heavy, so it waits under the willow.",
      greeting: "It hops closer, sideways, as if the wind had brought it.",
    },
  },
};

const TRAITS: Record<keyof Personality, readonly [more: string, less: string]> = {
  curiosity: ["This one is nosier than most.", "This one is less curious than most."],
  playfulness: ["This one plays more than most.", "This one is more serious than most."],
  shyness: ["This one is a little shyer than most.", "This one is bolder than most."],
  sociability: ["This one loves company.", "This one likes time alone."],
  liveliness: ["This one can hardly sit still.", "This one takes life slowly."],
};

/** What sets one creature apart from others of its kind. */
export function traitOf({ species, personality }: Creature): string {
  const usual = CREATURE_SPECIES[species].personality;
  const traits = Object.keys(TRAITS) as (keyof Personality)[];
  const difference = (trait: keyof Personality) => personality[trait] - usual[trait];
  const strongest = traits.reduce((a, b) => (Math.abs(difference(b)) > Math.abs(difference(a)) ? b : a));
  return TRAITS[strongest][difference(strongest) >= 0 ? 0 : 1];
}

export const FAVORITES: Record<SpotKind, string> = {
  flower: "the flower drifts",
  plant: "the plants that are still growing",
  mushroom: "the red toadstools",
  glow: "the things that glow",
  water: "the water’s edge",
  tree: "the shade under the trees",
  stone: "the mossy rocks",
  curiosity: "the lanterns and the blossom tree",
  open: "the open grass",
};

/** Every creature is an object of its own, under the same id as in the world. */
export function createCreatureObjects(creatures: readonly Creature[]): WorldObject[] {
  return creatures.map((creature) => {
    const { id, species, name, favorite } = creature;
    const { description, closer, activities } = CHARACTERS[species];
    const kind: ObjectKind = {
      name,
      category: "creature",
      label: CREATURE_SPECIES[species].label,
      description: `${description} ${traitOf(creature)}`,
      actions: ["talk", "inspect", "give", "discover"],
      closer: { day: closer },
      activities,
      secret: `${name} has a favourite place: ${FAVORITES[favorite]}. Watch for a while, and it will go back there.`,
    };
    return {
      id,
      kind,
      // Roomier than it is, because it is small and does not keep still.
      shapes: [{ form: "ball", center: [0, 0.3, 0], half: [0.29, 0.36, 0.29], turn: 0 }],
      parts: [],
      outlines: [circle(0, 0, 0.36)],
      base: [0, 0, 0],
      moves: true,
    };
  });
}

/** What something is called in the middle of a sentence. */
function nameOf(focus: string, creatures: readonly Creature[]): string {
  if (focus === "player") return "you";
  const friend = creatures.find(({ id }) => id === focus);
  if (friend) return friend.name;
  const kind = (KINDS as Record<string, ObjectKind>)[focus.replace(/-\d+$/, "") as KindId];
  return kind ? `the ${kind.name.toLowerCase()}` : "something";
}

const WITH_FOCUS: Partial<Record<Activity, string>> = {
  noticing: "Has noticed", "heading-over": "On the way to", exploring: "Exploring towards", studying: "Studying", sniffing: "Sniffing", glowing: "Glowing at", greeting: "Greeting",
  splashing: "Splashing in", dancing: "Dancing with", bouncing: "Playing with", tumbling: "Playing with",
};
const ALONE: Record<Activity, string> = {
  "looking-around": "Looking around", noticing: "Has noticed something", "heading-over": "On its way somewhere", strolling: "Out for a stroll", exploring: "Exploring", studying: "Looking closely",
  sniffing: "Sniffing the grass", glowing: "Glowing softly", splashing: "Splashing", dancing: "Dancing", bouncing: "Bouncing about", tumbling: "Tumbling in the grass", greeting: "Saying hello",
  resting: "Taking a rest", sheltering: "Sheltering from the rain", hiding: "Hiding", sleeping: "Fast asleep", waking: "Just waking up", fleeing: "Slipping away",
};

/** What a creature is doing, in a few words. */
export function describeActivity({ activity, purpose, focus }: Creature, creatures: readonly Creature[]): string {
  if (activity === "heading-over" && purpose === "sleep") return "Looking for a place to sleep";
  if (activity === "heading-over" && purpose === "shelter") return "Hurrying out of the rain";
  const isGame = activity === "dancing" || activity === "bouncing" || activity === "tumbling";
  // Nobody plays with a flower, only near one.
  const verb = focus !== null && (!isGame || focus === "player" || creatures.some(({ id }) => id === focus)) ? WITH_FOCUS[activity] : undefined;
  return verb ? `${verb} ${nameOf(focus!, creatures)}` : ALONE[activity];
}
