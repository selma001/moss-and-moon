import { create } from "zustand";
import { canTalk, type Facts, factsOf } from "@/game/conversation/facts";
import { goodbyeOf, greetingOf, puzzledBy, replyTo, type TopicId, TOPICS } from "@/game/conversation/replies";
import { MAX_HISTORY, MAX_MESSAGE, readReply, type TalkRequest } from "@/game/conversation/request";
import { selectWorld, useWorldStore } from "./world-store";

export interface Line {
  /** "aside" tells what happens, in nobody's voice. */
  from: "player" | "creature" | "aside";
  text: string;
}

/** A conversation lives only while it is on screen. It is never saved, and nothing in the game reads it. */
interface Conversation {
  /** The creature the player is talking to. */
  creature: string | null;
  lines: readonly Line[];
  /** How often each topic came up. */
  asked: Partial<Record<TopicId | "words", number>>;
  isThinking: boolean;
  /** It fell asleep or went off, so there is nobody left to answer. */
  isOver: boolean;
  /** What it said when the player left. */
  farewell: string | null;
  /** Whether the player can use their own words, which takes the server's help. */
  canWrite: boolean;
}

const SILENCE: Omit<Conversation, "canWrite"> = { creature: null, lines: [], asked: {}, isThinking: false, isOver: false, farewell: null };
export const useConversationStore = create<Conversation>(() => ({ ...SILENCE, canWrite: false }));

const { getState, setState } = useConversationStore;
const say = (...lines: Line[]) => setState((state) => ({ lines: [...state.lines, ...lines] }));

/** What is true right now, unless the creature can no longer talk. */
function currentFacts(): Facts | undefined {
  const { creature: id } = getState();
  const world = selectWorld(useWorldStore.getState());
  const creature = world?.creatures.find((other) => other.id === id);
  return world && creature && canTalk(creature) ? factsOf(world, creature.id) : undefined;
}

/** Notes that something came up, and returns how often it had before. */
function countUp(what: TopicId | "words"): number {
  const before = getState().asked[what] ?? 0;
  setState(({ asked }) => ({ asked: { ...asked, [what]: before + 1 } }));
  return before;
}

function trailOff() {
  setState({ isOver: true, isThinking: false });
  say({ from: "aside", text: "Its thoughts are somewhere else now. Perhaps a little later." });
}

/** Counts the conversations, so that a late answer never lands in the next one. */
let talk = 0;
const leave = (farewell: string | null = null) => {
  talk++;
  setState({ ...SILENCE, farewell });
};

let isWritingKnown = false;
/** Asks the server once whether it helps with free conversation. Without an answer, it does not. */
async function learnWhetherToWrite() {
  if (isWritingKnown) return;
  isWritingKnown = true;
  try {
    const response = await fetch("/api/talk");
    const answer: unknown = response.ok ? await response.json() : null;
    setState({ canWrite: (answer as { isOn?: unknown } | null)?.isOn === true });
  } catch {
    isWritingKnown = false;
  }
}

/** Longer than the server allows itself. */
const PATIENCE = 20_000;

async function askServer(request: TalkRequest): Promise<string | null> {
  try {
    const response = await fetch("/api/talk", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(request), signal: AbortSignal.timeout(PATIENCE) });
    return response.ok ? readReply(((await response.json()) as { reply?: unknown } | null)?.reply) : null;
  } catch {
    return null;
  }
}

let attention: string | null = null;

export const conversation = {
  begin(creature: string) {
    leave();
    setState({ creature });
    const facts = currentFacts();
    if (!facts) return leave();
    say({ from: "creature", text: greetingOf(facts) });
    void learnWhetherToWrite();
  },

  /** Brings up a topic. The answer is written by hand and true. */
  ask(topic: TopicId) {
    const { creature, isThinking, isOver } = getState();
    if (!creature || isThinking || isOver) return;
    const facts = currentFacts();
    if (!facts) return trailOff();
    say({ from: "player", text: TOPICS.find(({ id }) => id === topic)!.question }, { from: "creature", text: replyTo(topic, facts, countUp(topic)) });
  },

  /** Says something in the player's own words. */
  async tell(words: string) {
    const message = words.trim().slice(0, MAX_MESSAGE);
    const { creature, isThinking, isOver, canWrite, lines } = getState();
    if (!creature || isThinking || isOver || !canWrite || !message) return;
    const facts = currentFacts();
    if (!facts) return trailOff();
    const history = lines.flatMap(({ from, text }) => (from === "aside" ? [] : [{ from, text }])).slice(-MAX_HISTORY);
    say({ from: "player", text: message });
    setState({ isThinking: true });
    const started = talk;
    const reply = await askServer({ facts, history, message });
    // The player may have left, or be talking to somebody else by now.
    if (talk !== started) return;
    setState({ isThinking: false });
    say({ from: "creature", text: reply ?? puzzledBy(facts, countUp("words")) });
  },

  goodbye() {
    const facts = getState().isOver ? undefined : currentFacts();
    leave(facts && goodbyeOf(facts));
  },

  /** The player's attention is on this object now. Turning to something else ends the conversation. */
  follow(selected: string | null) {
    const { creature, farewell } = getState();
    if (selected === attention) return;
    attention = selected;
    if (creature !== null || farewell !== null) leave();
  },
};
