import { z } from "zod";
import { CREATURE_SPECIES_IDS, SPOT_KINDS } from "@/game/creatures/species";
import { SEASONS } from "@/game/environment/seasons";
import { WEATHER_KINDS } from "@/game/environment/weather";
import { HEARTS } from "@/game/friendship/bonds";
import { ITEM_IDS } from "@/game/items/items";
import type { Facts } from "./facts";

/** Longest message a player can send, and longest answer that is shown. */
export const MAX_MESSAGE = 200;
export const MAX_REPLY = 400;
/** How much of the conversation goes along with a message. */
export const MAX_HISTORY = 6;

const name = z.string().regex(/^[A-Z][a-z]{1,15}$/);
const count = z.number().int().min(0).max(100_000);

/** Only words from the game's own lists and plain numbers pass, so facts can never carry instructions. */
const factsSchema: z.ZodType<Facts> = z.strictObject({
  name,
  species: z.enum(CREATURE_SPECIES_IDS),
  hearts: z.number().int().min(0).max(HEARTS),
  mood: z.enum(["lively", "content", "tired"]),
  phase: z.enum(["dawn", "day", "dusk", "night"]),
  season: z.enum(SEASONS),
  weather: z.enum(WEATHER_KINDS),
  day: count,
  metDaysAgo: count,
  visits: count,
  lastGift: z.strictObject({ item: z.enum(ITEM_IDS), daysAgo: count }).nullable(),
  favouriteGift: z.enum(ITEM_IDS).nullable(),
  favouritePlace: z.enum(SPOT_KINDS),
  friends: z.array(z.strictObject({ name, isInseparable: z.boolean() })).max(5),
});

/** What the game asks the server when the player writes their own words. */
export const talkRequestSchema = z.strictObject({
  facts: factsSchema,
  history: z.array(z.strictObject({ from: z.enum(["player", "creature"]), text: z.string().min(1).max(MAX_REPLY) })).max(MAX_HISTORY),
  message: z.string().trim().min(1).max(MAX_MESSAGE),
});
export type TalkRequest = z.infer<typeof talkRequestSchema>;

/**
 * The only door through which words from outside enter the game. Returns plain text to show, or null
 * for anything that is not a short line of speech. Whatever comes out is shown, and never read again
 * by the game itself.
 */
export function readReply(answer: unknown): string | null {
  if (typeof answer !== "string") return null;
  const text = answer.replace(/\s+/g, " ").trim().replace(/^["“](.*)["”]$/, "$1").trim();
  const isSpeech = text.length > 0 && text.length <= MAX_REPLY && !/[<>{}[\]`\\|]|https?:|www\.|\p{Cc}|\p{Cf}/iu.test(text);
  return isSpeech ? text : null;
}
