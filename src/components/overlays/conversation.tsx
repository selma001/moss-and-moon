import { type FormEvent, useEffect, useRef, useState } from "react";
import { TOPICS } from "@/game/conversation/replies";
import { MAX_MESSAGE } from "@/game/conversation/request";
import { conversation, useConversationStore } from "@/store/conversation-store";

const BUBBLES = {
  player: "ml-8 self-end rounded-br-md bg-lavender",
  creature: "mr-8 self-start rounded-bl-md bg-parchment-deep/70",
  aside: "self-center text-center text-sm text-forest-soft italic",
} as const;

/** The player's own words. Only offered when the server can help the creature answer. */
function OwnWords({ name }: { name: string }) {
  const [text, setText] = useState("");
  const isThinking = useConversationStore((state) => state.isThinking);
  const send = (event: FormEvent) => {
    event.preventDefault();
    if (isThinking || !text.trim()) return;
    void conversation.tell(text);
    setText("");
  };
  return (
    <form onSubmit={send} className="mt-3 flex gap-2 short:mt-2">
      <input
        value={text}
        onChange={(event) => setText(event.target.value)}
        maxLength={MAX_MESSAGE}
        aria-label={`Say something to ${name}`}
        placeholder="Say something…"
        autoComplete="off"
        className="min-w-0 flex-1 rounded-full bg-cream/80 px-4 py-2 text-base placeholder:text-forest-soft"
      />
      <button type="submit" disabled={isThinking || !text.trim()} className="rounded-full bg-forest px-4 py-2 text-sm font-bold text-parchment disabled:opacity-50">
        Say
      </button>
    </form>
  );
}

/** Talking to a creature: what was said, and what the player can bring up. */
export function Conversation({ name }: { name: string }) {
  const { lines, isThinking, isOver, canWrite } = useConversationStore();
  const log = useRef<HTMLDivElement>(null);
  const section = useRef<HTMLDivElement>(null);

  // The button that opened this is gone, so the keyboard continues from here.
  useEffect(() => section.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    // Newer browsers return a promise here, which React would take for a clean-up function.
    void log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [lines, isThinking]);

  return (
    <div ref={section} role="group" aria-label={`Talking to ${name}`} tabIndex={-1} className="outline-none">
      <div ref={log} role="log" aria-label="What was said" tabIndex={0} className="mt-3 flex max-h-56 min-h-20 flex-col gap-2 overflow-y-auto pr-1 max-sm:max-h-32 short:mt-2 short:max-h-24">
        {lines.map(({ from, text }, i) => (
          // Lines are only ever added at the end.
          <p key={i} data-from={from} className={`w-fit animate-settle rounded-2xl px-4 py-2 leading-snug [overflow-wrap:anywhere] ${BUBBLES[from]}`}>
            {from !== "aside" && <span className="sr-only">{from === "player" ? "You: " : `${name}: `}</span>}
            {text}
          </p>
        ))}
        {isThinking && <p className={`w-fit animate-pulse rounded-2xl px-4 py-2 ${BUBBLES.creature}`}>…<span className="sr-only">{name} is thinking</span></p>}
      </div>

      {!isOver && (
        <ul aria-label="What to talk about" className="mt-3 flex flex-wrap gap-1.5 short:mt-2">
          {TOPICS.map(({ id, label }) => (
            <li key={id}>
              <button type="button" disabled={isThinking} onClick={() => conversation.ask(id)} className="rounded-full bg-sage/45 px-3 py-1.5 text-left text-sm leading-tight font-bold transition-colors hover:bg-sage/70 disabled:opacity-50 short:py-1">
                {label}
              </button>
            </li>
          ))}
        </ul>
      )}
      {!isOver && canWrite && <OwnWords name={name} />}

      <button type="button" onClick={() => conversation.goodbye()} className="mt-4 rounded-full bg-forest px-5 py-2 text-sm font-bold text-parchment transition-transform duration-200 hover:-translate-y-0.5 short:mt-2 short:py-1.5">
        {isOver ? "All right" : "Goodbye"}
      </button>
    </div>
  );
}

/** The last thing it said, for as long as the player stays. */
export function Farewell() {
  const text = useConversationStore((state) => state.farewell);
  return text && <p role="status" className="mt-3 animate-settle rounded-2xl rounded-bl-md bg-parchment-deep/70 px-4 py-2 leading-snug short:mt-2">{text}</p>;
}
