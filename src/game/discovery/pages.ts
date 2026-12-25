import type { Creature } from "@/game/creatures/creature";
import { CREATURE_SPECIES, type CreatureSpeciesId } from "@/game/creatures/species";
import { RESOURCES } from "@/game/gathering/resources";
import { CHARACTERS, FAVORITES, traitOf } from "@/game/interaction/creatures";
import { type KindId, KINDS, type ObjectKind } from "@/game/interaction/kinds";
import { type ItemId, itemOf, type Rarity } from "@/game/items/items";
import { GROWTH_STAGES, SPECIES, type Species, type SpeciesId } from "@/game/plants/species";
import { type Bond, bondWith, CLOSENESS, heartsOf } from "@/game/friendship/bonds";
import { companionsOf, type Friendship } from "@/game/friendship/friendships";
import { favouriteGiftOf } from "@/game/friendship/gifts";
import { memoriesOf, someOf } from "@/game/friendship/memories";
import { formatTime, readClock } from "@/game/time/clock";
import { seasonAt } from "@/game/environment/seasons";
import { definitionOf, DISCOVERIES, type DiscoveryCategory, type DiscoveryDefinition, habitatNote, natureIdOf, type Picture, type PictureId } from "./definitions";
import type { Discovery } from "./discoveries";
import type { Journal } from "./milestones";

/** The parts of the world the journal tells about. */
export interface Subject {
  discoveries: readonly Discovery[];
  journal: Journal;
  creatures: readonly Creature[];
  bonds: readonly Bond[];
  friendships: readonly Friendship[];
}

/** One card in the list of a category. A page that has not been found carries its hint and nothing else. */
export interface Page {
  id: string;
  group: string;
  picture: Picture;
  /** Null until it is found. */
  title: string | null;
  hint: string;
  rarity: Rarity | undefined;
  /** Found, but the player has not opened the journal since. */
  isNew: boolean;
  /** How fond this creature is of the player. */
  hearts?: number;
}

export interface PageDetails {
  id: string;
  label: string;
  title: string;
  picture: Picture;
  description: string;
  rarity: Rarity | undefined;
  /** When it was found, in words. */
  found: string;
  facts: readonly { label: string; text: string }[];
  /** What was seen on closer looks. */
  notes?: { title: string; seen: readonly string[]; left: number; invitation: string };
  /** What can be taken home, and whether it has been. */
  collects?: readonly { item: ItemId; isCollected: boolean }[];
  /** How a creature and the player get along. */
  bond?: { label: string; hearts: number; remembers: readonly string[]; favouriteGift: ItemId | null; friends: readonly { name: string; isInseparable: boolean }[]; strangers: number };
}

/** Whether this island has such an entry at all. Creatures are listed only if they live here. */
const belongs = ({ id, form }: DiscoveryDefinition, creatures: ReadonlySet<string>) => form === "entry" && (!id.startsWith("creature:") || creatures.has(id.slice("creature:".length)));

const nameOf = (creatures: readonly Creature[], id: string | undefined) => creatures.find((creature) => creature.id === id)?.name;

/** A secret must not be recognisable by its drawing either. */
const hiddenPicture = ({ category, picture }: DiscoveryDefinition): Picture => (category === "secrets" || category === "memories" ? { of: "mystery" } : { of: picture.of });

const STRANGERS = "Not met yet";

export function pagesOf({ discoveries, journal, creatures, bonds }: Subject, category: DiscoveryCategory): Page[] {
  const places = new Map(discoveries.map(({ id }, i) => [id, i]));
  const residents = new Set(creatures.map(({ id }) => id));
  const pages = DISCOVERIES.filter((definition) => definition.category === category && belongs(definition, residents)).map((definition): Page => {
    const { id, group, picture, title, hint, rarity } = definition;
    const place = places.get(id);
    if (place === undefined) {
      const isFamilyKnown = category !== "creatures" || places.has(`species:${picture.of}`);
      return { id, group: isFamilyKnown ? group : STRANGERS, picture: hiddenPicture(definition), title: null, hint: isFamilyKnown ? hint : definitionOf(`species:${picture.of}`)!.hint, rarity: undefined, isNew: false };
    }
    const discovery = discoveries[place]!;
    const bond = id.startsWith("creature:") && bondWith(bonds, id.slice(9));
    return { id, group, picture: pictureAbout(discovery, picture), title: id.startsWith("creature:") ? (nameOf(creatures, id.slice(9)) ?? title) : title, hint, rarity, isNew: place >= journal.read, ...(bond && { hearts: heartsOf(bond) }) };
  });
  // Whoever has been met comes first.
  return [...pages.filter(({ group }) => group !== STRANGERS), ...pages.filter(({ group }) => group === STRANGERS)];
}

export interface Tally {
  found: number;
  total: number;
}

export function tallyOf(subject: Subject, category: DiscoveryCategory): Tally {
  const pages = pagesOf(subject, category);
  return { found: pages.filter(({ title }) => title !== null).length, total: pages.length };
}

/** How many entries, not counting notes, have been added since the player last read the journal. */
export const countNew = ({ discoveries, journal }: Pick<Subject, "discoveries" | "journal">) => discoveries.slice(journal.read).filter(({ id }) => definitionOf(id)?.form === "entry").length;

export function describeMoment({ tick, isEarlier }: Discovery): string {
  const { day, minuteOfDay } = readClock(tick);
  return isEarlier ? `Some time before the end of day ${day}` : `Day ${day}, ${formatTime(minuteOfDay)}, in ${seasonAt(tick)}`;
}

/** Memories show whom or what they were about. */
function pictureAbout({ id, about }: Discovery, picture: Picture): Picture {
  if (!about || !id.startsWith("memory:")) return picture;
  const subject = definitionOf(about) ?? definitionOf(`creature:${about}`);
  if (subject) return subject.picture;
  return id === "memory:first-season" || id === "memory:first-lantern" ? picture : { of: about as PictureId };
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

function recall({ id, about }: Discovery, fallback: string, creatures: readonly Creature[]): string {
  if (!about) return fallback;
  switch (id) {
    case "memory:first-creature": {
      const creature = creatures.find((other) => other.id === about);
      return creature ? `You met ${creature.name}, a ${CREATURE_SPECIES[creature.species].label}. That is how you began to know everyone.` : fallback;
    }
    case "memory:first-gift":
      return `You gave away ${someOf(about as ItemId)}. It has been looked after ever since.`;
    case "memory:first-favourite":
    case "memory:first-friend":
    case "memory:dear-friend": {
      const creature = creatures.find((other) => other.id === about);
      if (!creature) return fallback;
      if (id === "memory:first-favourite") return `You brought ${creature.name} ${someOf(favouriteGiftOf(creature))}. There is nothing ${creature.name} loves more.`;
      return id === "memory:first-friend" ? `${creature.name} began to look forward to seeing you. You have a friend here now.` : `${creature.name} would know you anywhere, however long you stay away.`;
    }
    case "memory:first-gathering":
      return `The first thing to go into your satchel: ${lowerFirst(itemOf(about as ItemId).name)}. ${itemOf(about as ItemId).description}`;
    case "memory:first-crafted":
      return `The first thing you made was a ${lowerFirst(itemOf(about as ItemId).name)}. ${itemOf(about as ItemId).description}`;
    case "memory:first-decoration":
      return `You found a place for a ${lowerFirst(itemOf(about as ItemId).name)}, and the island became a little more yours.`;
    case "memory:first-discovery":
      return `${definitionOf(about)?.title ?? "Something hidden"}. It had been there all along.`;
    case "memory:first-season":
      return `The island slipped into ${about} while you were looking after it.`;
    default:
      return fallback;
  }
}

const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? "" : "s"}`;

/** What a plant likes, in words. They follow from the numbers the simulation grows it by. */
function preferencesOf({ light, nightGrowth, warmth, thirst, days }: Species) {
  const sun = light.best >= 0.95 ? "Full sun" : light.best >= 0.6 ? "Sun with some shade" : light.best >= 0.4 ? "Clouds and half shade" : "Moonlight";
  const heat = warmth.best >= 0.65 ? "warm days" : warmth.best >= 0.5 ? "mild days" : "cool days";
  return {
    likes: `${sun}, and ${heat}.${nightGrowth >= 0.9 ? " It grows after dark." : ""}`,
    water: thirst > 0.6 ? "Drinks a great deal." : thirst > 0.35 ? "Drinks a fair amount." : "Hardly ever thirsty.",
    growth: `About ${plural(Math.round(days.seed + days.sprout + days.young + days.mature), "good day")} from seed to flower.`,
    flowering: `Stays open for about ${plural(days.flowering, "day")}, rests, and flowers again.`,
  };
}

/** Everything about one entry. Undefined until it is found, so nothing can be shown too early. */
export function detailsOf({ discoveries, creatures, bonds, friendships }: Subject, id: string): PageDetails | undefined {
  const discovery = discoveries.find((found) => found.id === id);
  const definition = definitionOf(id);
  if (!discovery || definition?.form !== "entry") return undefined;
  const { title, description, category, rarity, group } = definition;
  const known = new Set(discoveries.map((found) => found.id));
  const page = { id, label: group, title, picture: pictureAbout(discovery, definition.picture), description, rarity, found: describeMoment(discovery), facts: [] };
  const [family, name] = id.split(":") as [string, string];

  if (family === "species") {
    const species = name as CreatureSpeciesId;
    const activities = Object.entries(CHARACTERS[species].activities);
    const seen = activities.filter(([activity]) => known.has(`sighting:${species}.${activity}`)).map(([, text]) => text);
    const residents = creatures.filter((creature) => creature.species === species);
    const met = residents.filter((creature) => known.has(`creature:${creature.id}`)).map((creature) => creature.name);
    return {
      ...page, label: "Family",
      facts: [
        { label: "Looks", text: CHARACTERS[species].closer },
        { label: "Feels at home", text: habitatNote(species) },
        { label: "Met so far", text: met.length === residents.length ? `${met.join(", ")}. That is all of them.` : `${met.join(", ")}. There are others.` },
      ],
      notes: { title: "Seen with your own eyes", seen, left: activities.length - seen.length, invitation: "Inspect one while it is busy to add to this page." },
    };
  }
  if (family === "creature") {
    const creature = creatures.find((other) => other.id === name);
    if (!creature) return undefined;
    const bond = bondWith(bonds, name);
    const favourite = favouriteGiftOf(creature);
    // Friends the player has not met yet stay nameless.
    const [friends, strangers] = companionsOf(friendships, name).reduce<[{ name: string; isInseparable: boolean }[], number]>(
      ([met, unmet], { id: other, isInseparable }) => {
        const friend = known.has(`creature:${other}`) ? nameOf(creatures, other) : undefined;
        return friend ? [[...met, { name: friend, isInseparable }], unmet] : [met, unmet + 1];
      },
      [[], 0],
    );
    return {
      ...page, label: CREATURE_SPECIES[creature.species].label, title: creature.name, description: traitOf(creature),
      facts: [{ label: "Favourite place", text: known.has(`favourite:${name}`) ? `${FAVORITES[creature.favorite].replace(/^./, (first) => first.toUpperCase())}.` : "You have not found out yet." }],
      bond: {
        label: bond ? CLOSENESS[heartsOf(bond)]!.label : "Has not noticed you yet",
        hearts: bond ? heartsOf(bond) : 0,
        remembers: bond ? memoriesOf(bond) : [],
        favouriteGift: bond?.gifts.some(({ item }) => item === favourite) ? favourite : null,
        friends,
        strangers,
      },
    };
  }
  if (category === "plants") {
    const species = name as SpeciesId;
    const { stages }: ObjectKind = KINDS[species];
    const { likes, water, growth, flowering } = preferencesOf(SPECIES[species]);
    const seen = GROWTH_STAGES.filter((stage) => known.has(`sighting:${species}.${stage}`));
    return {
      ...page, label: "Plant",
      facts: [{ label: "Likes", text: likes }, { label: "Water", text: water }, { label: "Growth", text: growth }, { label: "In flower", text: seen.includes("flowering") ? flowering : "You have not looked closely at an open flower yet." }],
      notes: { title: "How it grows", seen: seen.map((stage) => stages![stage]), left: GROWTH_STAGES.length - seen.length, invitation: "Inspect it again when it has changed." },
    };
  }
  if (category === "nature") {
    const kinds = (Object.keys(KINDS) as KindId[]).filter((kind) => natureIdOf(kind) === id);
    const items = id === "nature:moonbell-dew" ? (["moonbell-dew"] as const) : [...new Set(kinds.flatMap((kind) => RESOURCES[kind]?.yields.map(({ item }) => item) ?? []))];
    const closer = kinds[0] && KINDS[kinds[0]].closer.day;
    return { ...page, facts: closer ? [{ label: "Up close", text: closer }] : [], ...(items.length > 0 && { collects: items.map((item) => ({ item, isCollected: known.has(`collected:${item}`) })) }) };
  }
  if (category === "memories") return { ...page, label: "Memory", description: recall(discovery, description, creatures) };
  return page;
}
