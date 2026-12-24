import { useEffect } from "react";
import { JournalIcon } from "@/components/ui/icons";
import { milestoneOf } from "@/game/discovery/milestones";
import { journal, type JournalNews, useJournalStore } from "@/store/journal-store";

const VISIBLE_MS = { entries: 3800, milestone: 9000 };

function Note({ news }: { news: JournalNews }) {
  const { key, kind } = news;
  useEffect(() => {
    const timer = setTimeout(() => journal.forget(key), VISIBLE_MS[kind]);
    return () => clearTimeout(timer);
  }, [key, kind]);

  if (news.kind === "entries") {
    const [first, ...others] = news.titles;
    return (
      <button type="button" onClick={() => journal.open(news.section)} className="flex max-w-72 animate-settle items-center gap-2 rounded-full bg-parchment py-1.5 pr-4 pl-3 text-left text-sm leading-tight shadow-soft">
        <JournalIcon className="size-5 shrink-0 text-moss" />
        <span className="min-w-0 truncate">
          In your journal: <strong>{first}</strong>
          {others.length > 0 && ` and ${others.length} more`}
        </span>
      </button>
    );
  }
  const { title, reached, rewards } = milestoneOf(news.id);
  return (
    <button type="button" onClick={() => journal.open("journey")} className="block w-72 max-w-full animate-settle rounded-3xl bg-parchment p-4 text-left leading-snug shadow-soft">
      <span className="text-sm text-forest-soft">A new page in your journal</span>
      <strong className="block font-display text-xl leading-tight">{title}</strong>
      <span className="mt-1 block">{reached}</span>
      <span className="mt-2 block rounded-2xl bg-dream px-3 py-1.5 text-sm font-bold">
        {rewards.map(({ id, label }) => (
          <span key={id} className="block">
            {label}
          </span>
        ))}
      </span>
    </button>
  );
}

/** Mentions what was just written down. It never covers the island and goes away by itself. */
export function JournalNote() {
  const news = useJournalStore((state) => state.news[0]);
  return (
    <div role="status" className="absolute top-full right-0 mt-2.5 w-max max-w-[calc(100vw-2rem)] empty:hidden">
      {news && <Note key={news.key} news={news} />}
    </div>
  );
}
