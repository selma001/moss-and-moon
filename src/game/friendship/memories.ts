import type { ItemId } from "@/game/items/items";
import { itemOf } from "@/game/items/items";
import { readClock } from "@/game/time/clock";
import type { Bond, Gift } from "./bonds";

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
/** An item in the middle of a sentence, such as "a daisy" or "some reed". */
export function someOf(item: ItemId): string {
  const name = lowerFirst(itemOf(item).name);
  if (/(seeds|moss|dew)$/.test(name)) return `some ${name}`;
  return `${/^[aeiou]/.test(name) ? "an" : "a"} ${name}`;
}
const times = (count: number) => (count === 2 ? "twice" : `${count} times`);

export const lastGiftOf = ({ gifts }: Pick<Bond, "gifts">): Gift | undefined => gifts.reduce<Gift | undefined>((last, gift) => (last && last.lastAt >= gift.lastAt ? last : gift), undefined);

/** What a creature remembers of the player, in short sentences. All of it really happened. */
export function memoriesOf({ metAt, visits, gifts }: Bond): string[] {
  const last = lastGiftOf({ gifts });
  const often = gifts.reduce<Gift | undefined>((most, gift) => (gift.count > (most?.count ?? 1) ? gift : most), undefined);
  return [
    `You first met on day ${readClock(metAt).day}.`,
    ...(visits > 1 ? [`You have come by on ${visits} different days.`] : []),
    ...(last ? [`You brought it ${someOf(last.item)} on day ${readClock(last.lastAt).day}.`] : []),
    ...(often ? [`You have given it ${someOf(often.item)} ${times(often.count)}.`] : []),
  ];
}
