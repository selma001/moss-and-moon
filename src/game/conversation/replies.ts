import type { CreatureSpeciesId } from "@/game/creatures/species";
import type { Season } from "@/game/environment/seasons";
import type { WeatherKind } from "@/game/environment/weather";
import { someOf } from "@/game/friendship/memories";
import { FAVORITES } from "@/game/interaction/creatures";
import type { Facts } from "./facts";

/** What the player can bring up. */
export const TOPICS = [
  { id: "day", label: "Your day", question: "How is your day?" },
  { id: "weather", label: "The weather", question: "How do you like this weather?" },
  { id: "memory", label: "How we met", question: "Do you remember when we met?" },
  { id: "likes", label: "Favourite things", question: "What do you like best?" },
  { id: "friends", label: "Friends", question: "Who are your friends?" },
  { id: "place", label: "Favourite place", question: "Where do you like to be?" },
] as const;
export type TopicId = (typeof TOPICS)[number]["id"];

type Lines = readonly [string, ...string[]];

/** How one family talks. Words in braces are filled in with what is true. */
interface Voice {
  /** By how close it feels: strangers, familiar faces, friends, and good friends. */
  hello: readonly [Lines, Lines, Lines, Lines];
  bye: Lines;
  mood: Record<Facts["mood"], Lines>;
  time: Record<Facts["phase"], string>;
  weather: Record<WeatherKind | "stars", string>;
  season: Record<Season, string>;
  metToday: Lines;
  met: Lines;
  visits: string;
  gift: string;
  /** Not yet ready to say what it loves most. */
  likesSecretly: Lines;
  likes: Lines;
  noFriends: Lines;
  friends: Lines;
  inseparable: Lines;
  place: Lines;
  /** It did not follow what the player said. */
  puzzled: Lines;
}

const VOICES: Record<CreatureSpeciesId, Voice> = {
  mossling: {
    hello: [
      ["Oh! You are tall. Are you a tree?", "Hm? A new thing. A new thing that talks!"],
      ["It is you again. I was wondering about you.", "Oh, you. I remember your shoes."],
      ["There you are! I have so many things to ask.", "You came! Look at this. No, wait. Look at you."],
      ["My favourite tall one! Sit. I saved up all my questions.", "I knew your footsteps. They are the good ones."],
    ],
    bye: ["Going? If you find something odd on the way, remember it for me.", "Bye. I will look at this stone a little longer."],
    mood: {
      lively: ["Full of questions! I have looked under nine things already.", "Very good. I found something round. Then I lost it. Then I found it again."],
      content: ["Good. Slow and mossy.", "A looking sort of day. Those are the best ones."],
      tired: ["Long. I looked at so many things that my eyes are full.", "My leaves are drooping. Are they drooping? They feel droopy."],
    },
    time: {
      dawn: "Everything has drops on it in the morning. I am counting them.",
      day: "There is so much light. You can see all the small things.",
      dusk: "The light is going orange. I like to see what it does to the stones.",
      night: "It is dark, and I am still up. Do not tell the others.",
    },
    weather: {
      sunny: "Sun makes the moss warm. I am mostly moss, so I am mostly warm.",
      cloudy: "The clouds are thinking about something. I would like to know what.",
      rainy: "Rain! Good for moss, but too loud for looking. I like it from under a tree.",
      windy: "The wind keeps turning things over. It is as curious as I am.",
      stars: "So many lights up there. Has anybody looked underneath them?",
    },
    season: {
      spring: "It is spring. Something new comes up every time I blink.",
      summer: "It is summer. The shade is full of interesting smells.",
      autumn: "It is autumn. The leaves come down, so I can finally see them up close.",
      winter: "It is winter. Everything is asleep, but I still knock.",
    },
    metToday: ["That was today! I remember it very well. It was only just now.", "Yes. You looked at me, and I looked at you. Today is a good day for looking."],
    met: ["It was {met}. I thought you were a new sort of tree.", "Of course. {Met}. I had been studying something, and then there was you."],
    visits: "You have come on {visits} different days. I count them, like mushrooms.",
    gift: "You brought me {gift} {gifted}. I have looked at it from every side.",
    likesSecretly: ["Oh, many things. Ask me again when I know you better.", "Things that grow in quiet places. That is all I am saying."],
    likes: ["{Favourite}. There is nothing better. I have checked.", "If I could keep one thing, it would be {favourite}."],
    noFriends: ["I say hello to everybody. I am still finding out who says it back.", "The stones, mostly. They are good listeners."],
    friends: ["{Friends}. We look at things together.", "I like {friends}. They let me ask twice."],
    inseparable: ["{Best}! If I find something good, I show {best} first.", "{Best} and I go everywhere. Well, everywhere with moss."],
    place: ["By {place}. There is always something I missed last time.", "Have you been to {place}? Go slowly. Look down."],
    puzzled: ["Hm. I turned that over, and there was nothing under it. Say it another way?", "I do not know that one. I know mushrooms."],
  },
  lumi: {
    hello: [
      ["…oh. You can see me.", "…hello. Please, not too close."],
      ["…you again. That is all right.", "I saw you before you saw me."],
      ["You came. I kept a little light on.", "Hello. It is quieter with you here. The good kind."],
      ["I hoped it was you. Look, I am glowing. I cannot help it.", "Stay a while. The night is nicer with you in it."],
    ],
    bye: ["…goodnight. Walk softly.", "I will be here, when it is dark."],
    mood: {
      lively: ["The dark is soft, and I feel light.", "I danced a little. Nobody saw. Now you know."],
      content: ["Quiet. Quiet is good.", "I am drifting. It is a fine thing to do."],
      tired: ["My light is low. It comes back. It always does.", "I am a little dim. Let us whisper."],
    },
    time: {
      dawn: "The sky is getting loud. I will be asleep soon.",
      day: "It is very bright. I do not know this part of the day well.",
      dusk: "This is the best moment. Everything is about to glow.",
      night: "It is my time. The glowcaps are awake too.",
    },
    weather: {
      sunny: "It was a bright day, they tell me. I keep to what is left of it.",
      cloudy: "The clouds hide the moon. Then I have to be the moon.",
      rainy: "Every drop has a tiny light in it, if you look when I am near.",
      windy: "The wind pushes me about. I let it. We are old friends.",
      stars: "Clear and deep. I think some of those are my cousins.",
    },
    season: {
      spring: "It is spring. The nights smell of flowers that have only just shut.",
      summer: "It is summer. The nights are short. I must be quick.",
      autumn: "It is autumn. The dark comes early, like a kind guest.",
      winter: "It is winter. Long, long nights. I am never happier.",
    },
    metToday: ["It was only just now. I was a little afraid. Only a little.", "Just now. I nearly hid."],
    met: ["It was {met}. I wanted to hide. I am glad I did not go far.", "{Met}. You stood very still. I liked that."],
    visits: "You have come on {visits} different days. I noticed every one.",
    gift: "You left me {gift} {gifted}. I kept it where it is dark, so that I could light it.",
    likesSecretly: ["…that is a secret. Not for ever. Just for now.", "Small things that shine, or smell of evening. I will tell you more some day."],
    likes: ["{Favourite}. …I have not told many.", "When I think of something lovely, it is {favourite}."],
    noFriends: ["I watch the others from far away. It is almost like having company.", "Not yet. I am slow at it."],
    friends: ["{Friends}. We are quiet together.", "There is {friends}. It took a long time. It was worth it."],
    inseparable: ["{Best}. We are the same kind of quiet.", "I always know where {best} is, even in the dark."],
    place: ["Near {place}. Come when it is dark, and do not hurry.", "You will find me by {place}. I will see you first."],
    puzzled: ["…I do not have words for that.", "That one drifted past me. It is all right. Stay anyway."],
  },
  puffkin: {
    hello: [
      ["Hello hello! I do not know you! Do you want to be friends?", "Oh! Somebody new! Watch how high I can jump!"],
      ["You came back! I knew it! I told everyone!", "It is you! It is you! Hello!"],
      ["My friend! My friend is here! Look, everyone!", "Yes! I was just about to be bored, and now I am not!"],
      ["You you you! Today is the best day, and it was already the best day!", "I heard you coming, and my ears did the thing!"],
    ],
    bye: ["Bye! Come back soon! Come back sooner than soon!", "Bye bye! I will keep bouncing so that you can find me!"],
    mood: {
      lively: ["So good! I bounced eleven times! Twelve!", "The best! Do you want to race? I have already started!"],
      content: ["Good! I had a nap and a hop and a nap.", "Lovely! I smelled a flower, and it smelled me back."],
      tired: ["Oof. Good. I bounced all my bounces.", "Sleepy good. I may fall over in a moment. That is normal."],
    },
    time: {
      dawn: "Morning! It is all new! Nobody has used it yet!",
      day: "The grass is warm, and there is so much of it!",
      dusk: "The sun is going to bed. It always goes first. I win!",
      night: "It is night! I am not tired! I am… a bit tired.",
    },
    weather: {
      sunny: "Sunshine! It gets right down into the fluff!",
      cloudy: "The clouds are puffkins too, did you know? Very big ones.",
      rainy: "I get all flat when it rains! Do not look! All right, look.",
      windy: "Wind! If I jump at the right time, I nearly fly!",
      stars: "Look at them all! Do they ever come down to play?",
    },
    season: {
      spring: "It is spring! Flowers! Flowers to hide behind!",
      summer: "It is summer! The days are so long that you can play twice!",
      autumn: "It is autumn! Have you jumped in the leaves? You must!",
      winter: "It is winter! I am extra fluffy. Go on, say it. Extra fluffy.",
    },
    metToday: ["That was today! Best thing that happened today! And I found a daisy!", "Yes! Just now! I was here, and you were there!"],
    met: ["It was {met}! I hopped, and you smiled! Or you were squinting!", "{Met}! I remember, because it was a good one!"],
    visits: "You have come on {visits} different days! That is so many! I cannot count that high, but the others told me!",
    gift: "You gave me {gift} {gifted}! I showed it to everybody, and then to everybody again!",
    likesSecretly: ["You have to guess! I will give you a hint: I like it!", "Soft things! Bright things! I will tell you when we are proper friends!"],
    likes: ["{Favourite}! {Favourite}! Did I say it? {Favourite}!", "It is {favourite}! I dream about it! I kick in my sleep!"],
    noFriends: ["Everybody! They just do not know it yet!", "You! And soon all the others!"],
    friends: ["{Friends}! We play the running game! There are no rules!", "I have {friends}! And you! That is so many!"],
    inseparable: ["{Best}! {Best} is the very best one!", "Me and {best}! Always! We even nap at the same time!"],
    place: ["{Place}! Race you!", "I love {place}! It is very good for bouncing!"],
    puzzled: ["I do not know what that means, but I like how you said it!", "Ha! What? Say it again, but with a hop!"],
  },
  dewdrop: {
    hello: [
      ["Mm? Oh. Hello. Were you always there?", "Hello, new one. Sit down. There is plenty of shore."],
      ["Ah. You. Good.", "Mm. I was dreaming of somebody, and here somebody is."],
      ["Hello, dear. The water said that you were coming.", "Oh, good. Come and be slow with me."],
      ["There you are. Lean here. That is your place.", "Mm. My favourite ripple."],
    ],
    bye: ["Go gently. I will be here. I am always here.", "Mm. Goodbye. Come back like the tide."],
    mood: {
      lively: ["I splashed. Twice. It was a big day.", "Wide awake, look. Both eyes."],
      content: ["Mm. Soft. The water is telling a long story.", "Good. I moved a little. Then I did not."],
      tired: ["Sleepy. But I am always sleepy, so I must be very well.", "Mm… sorry. What was the question?"],
    },
    time: {
      dawn: "The water is pink in the morning. I stay very still, so as not to spill it.",
      day: "The light is dancing on the bottom. I am watching it, so I need not dance.",
      dusk: "The day is folding itself up. So am I.",
      night: "It is late, is it not? The water does not mind. Neither do I.",
    },
    weather: {
      sunny: "Warm on top, cool underneath. Just as I like it.",
      cloudy: "A blanket on the sky. How thoughtful.",
      rainy: "Rain. All my little cousins have come to visit.",
      windy: "The wind is ruffling the water. It will settle. Things do.",
      stars: "There are two skies now. One is in the water.",
    },
    season: {
      spring: "It is spring. The water has woken up. I have nearly woken up.",
      summer: "It is summer. I may not leave the water at all.",
      autumn: "It is autumn. Little leaf boats go by. I wish them well.",
      winter: "It is winter. The cold makes me slow. Slower.",
    },
    metToday: ["Mm, today. It feels longer. That is a compliment.", "Just now, dear. You have a gentle shadow."],
    met: ["It was {met}. You made a small ripple, and it has not stopped.", "{Met}. I was half asleep. You were the nice half."],
    visits: "You have come on {visits} different days. Like drops. That is how ponds are made.",
    gift: "You gave me {gift} {gifted}. I put it where I can see it without getting up.",
    likesSecretly: ["Mm. It will come to me. Ask again, when we have sat together more.", "Quiet things. Things that are nice to hold."],
    likes: ["{Favourite}. Just thinking of it makes me sigh.", "Mm. {Favourite}. I would even get up for that."],
    noFriends: ["The water. And whoever comes by. Nobody has stayed yet.", "I wave to them all. By the time I have finished, they are gone."],
    friends: ["{Friends}. They slow down for me.", "Mm. {Friends}. We say very little, and it is lovely."],
    inseparable: ["{Best}. We lean. That is all, and that is plenty.", "{Best} knows how I like my silences."],
    place: ["{Place}. You can hear everything from there, if you do nothing.", "Mm. {Place}. Bring nothing. Stay long."],
    puzzled: ["Mm. That went by too quickly for me.", "I let that one float past. Do you mind?"],
  },
  nimbling: {
    hello: [
      ["Oh. You came over the stones. Did they wobble?", "Hello. You are very heavy. I mean that kindly."],
      ["You again. Did the wind bring you too?", "Hello, heavy one. I kept the grass warm."],
      ["I saw you from up here! I was only a little way up.", "You came. I felt it in my wool."],
      ["My favourite ground person! Stand close, so that I do not drift off.", "There you are. Now I can come down."],
    ],
    bye: ["Going down again? Hold on to something.", "Bye. I will wave from as high as I can get."],
    mood: {
      lively: ["I jumped so high that I saw the other side of the willow.", "Light! So light. I had to eat a berry to stay down."],
      content: ["Soft. Like the middle of a cloud.", "Good. I had some grass. Then I had a thought. Then more grass."],
      tired: ["Heavy today. Even my ears.", "I counted people jumping over a fence. I always fall asleep at two."],
    },
    time: {
      dawn: "The mist is going home. I waved to it.",
      day: "So bright. My eyes want to close, and I am letting them.",
      dusk: "The sky is getting deeper. Soon there will be room to jump.",
      night: "This is the best part. The moon is closest now.",
    },
    weather: {
      sunny: "It is a very loud sun. I will be under the willow.",
      cloudy: "All my relatives are up there today. It is nice to be visited.",
      rainy: "Rain gets into my wool. Then I weigh as much as you.",
      windy: "Hold on to me? Only a little. Only until it stops.",
      stars: "I tried to jump to that one. It is further than it looks.",
    },
    season: {
      spring: "It is spring. The grass tastes of beginnings.",
      summer: "It is summer. The nights are short, so I jump quickly.",
      autumn: "It is autumn. The leaves are learning to fly. I give them advice.",
      winter: "It is winter. When it is cold I am warm, because I am a blanket.",
    },
    metToday: ["Today. Just now. I have not even landed yet.", "This day. I remember, because you were so tall."],
    met: ["It was {met}. You stood very still, and I liked that.", "{Met}. The stones were still wobbling from your steps."],
    visits: "You have been here on {visits} different days. I count them with jumps.",
    gift: "You gave me {gift} {gifted}. I sleep next to it, so that it does not float off.",
    likesSecretly: ["I like it when things are light. The rest I will tell you later.", "Hm. I know, but I am not sure that you should know yet."],
    likes: ["{Favourite}. It makes me jump. Watch.", "I dream about {favourite}. Then I wake up and there is only grass."],
    noFriends: ["Only the moon so far. It does not come down much.", "Nobody yet. They are all so firmly on the ground."],
    friends: ["{Friends}. We float at the same height.", "{Friends}. We nap in one heap. It is very quiet."],
    inseparable: ["{Best}. When one of us drifts, the other one holds on.", "{Best}. Nobody can tell where I stop and {Best} begins."],
    place: ["{Place}. It is soft to land there.", "I like {place}. You can hear the sky."],
    puzzled: ["That went over my head. Most things do not.", "Hm? I was up there for a moment. What was it?"],
  },
};

const list = (names: readonly string[]) => (names.length < 2 ? names.join() : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const daysAgo = (days: number) => (days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`);

/** Fills in the words in braces. A capital letter in the name asks for one in the text. */
function fill(line: string, { friends, favouriteGift, favouritePlace, lastGift, metDaysAgo, visits }: Facts): string {
  const words: Record<string, string> = {
    met: daysAgo(metDaysAgo),
    visits: String(visits),
    gift: lastGift ? someOf(lastGift.item) : "something",
    gifted: daysAgo(lastGift?.daysAgo ?? 0),
    favourite: favouriteGift ? someOf(favouriteGift) : "something",
    friends: list(friends.map(({ name }) => name)),
    best: friends[0]?.name ?? "somebody",
    place: FAVORITES[favouritePlace],
  };
  return line.replace(/\{(\w+)\}/g, (_, word: string) => {
    const text = words[word.toLowerCase()]!;
    return /^[A-Z]/.test(word) ? upperFirst(text) : text;
  });
}

/** Everything it could truthfully say about a topic, most fitting first. */
function linesAbout(topic: TopicId, facts: Facts): readonly string[] {
  const voice = VOICES[facts.species];
  switch (topic) {
    case "day":
      return [voice.mood[facts.mood][0], voice.time[facts.phase], ...voice.mood[facts.mood].slice(1)];
    case "weather":
      return [facts.weather === "sunny" && facts.phase === "night" ? voice.weather.stars : voice.weather[facts.weather], voice.season[facts.season]];
    case "memory": {
      const [first, ...others] = facts.metDaysAgo > 0 ? voice.met : voice.metToday;
      return [first, ...(facts.lastGift ? [voice.gift] : []), ...(facts.visits > 1 ? [voice.visits] : []), ...others];
    }
    case "likes":
      return facts.favouriteGift ? voice.likes : voice.likesSecretly;
    case "friends":
      if (facts.friends.length === 0) return voice.noFriends;
      return facts.friends[0]!.isInseparable ? [voice.inseparable[0], ...voice.friends, ...voice.inseparable.slice(1)] : voice.friends;
    case "place":
      return voice.place;
  }
}

const turn = (lines: readonly string[], facts: Facts, count: number) => fill(lines[count % lines.length]!, facts);

/** Its answer to a question. `asked` is how often this came up already: it does not say the same thing twice in a row. */
export const replyTo = (topic: TopicId, facts: Facts, asked = 0): string => turn(linesAbout(topic, facts), facts, asked);
export const greetingOf = (facts: Facts): string => turn(VOICES[facts.species].hello[Math.min(facts.hearts, 3)]!, facts, facts.day);
export const goodbyeOf = (facts: Facts): string => turn(VOICES[facts.species].bye, facts, facts.day);
export const puzzledBy = (facts: Facts, asked = 0): string => turn(VOICES[facts.species].puzzled, facts, asked);
