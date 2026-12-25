import { useEffect, useMemo, useRef, useState } from "react";
import { Hearts } from "@/components/ui/hearts";
import { ItemArt } from "@/components/ui/item-art";
import { DISCOVERY_CATEGORIES, type DiscoveryCategory } from "@/game/discovery/definitions";
import { detailsOf, type Page, pagesOf, type PageDetails, type Subject } from "@/game/discovery/pages";
import { itemOf, RARITIES } from "@/game/items/items";
import { journal, useJournalStore } from "@/store/journal-store";
import { EntryArt } from "./art";
import { Flourish, ProgressVine } from "./ornaments";

const INTRODUCTIONS: Record<DiscoveryCategory, { text: string; empty: string }> = {
  creatures: { text: "Everyone who lives here, as I got to know them.", empty: "Somebody is bound to come by. Click on them to say hello." },
  plants: { text: "What grows here, and how it likes to be treated.", empty: "Click on anything growing in its own small mound of soil." },
  nature: { text: "What the island is made of, and what it gives away.", empty: "Every flower, tree and stone has a place on this page. Click on one." },
  secrets: { text: "Things that do not show themselves to everyone.", empty: "Look for the Discover button, and have a closer look after dark." },
  memories: { text: "Days worth remembering.", empty: "These pages fill themselves. Just be here." },
};
const SHOWN = { all: "All", found: "Found", hidden: "Still to find" } as const;
type Shown = keyof typeof SHOWN;

function Card({ page: { id, picture, title, hint, isNew, rarity, hearts }, isChosen }: { page: Page; isChosen: boolean }) {
  const isFound = title !== null;
  return (
    <button
      type="button"
      aria-label={isFound ? `${title}${isNew ? ", new" : ""}` : `Not found yet. ${hint}`}
      aria-pressed={isChosen}
      data-entry={id}
      onClick={() => journal.show(id)}
      className={`group relative flex w-full flex-col items-center gap-1 rounded-2xl px-1.5 pt-2.5 pb-2 text-center transition-[background-color,box-shadow] duration-200 aria-pressed:shadow-[inset_0_0_0_2.5px_var(--color-moss)] ${isFound ? "bg-white/75 shadow-[0_2px_8px_-3px_rgb(120_90_60/0.35)] hover:bg-white" : "border-2 border-dashed border-[#e4cfb2] bg-transparent hover:bg-white/35"}`}
    >
      <EntryArt picture={picture} isHidden={!isFound} className="size-14 transition-transform duration-300 group-hover:-translate-y-0.5" />
      <span className={`line-clamp-2 grid min-h-[2.1em] place-items-center text-[0.82rem] leading-[1.05] font-bold ${isFound ? "" : "text-[#8a7461]"}`}>{title ?? "?"}</span>
      {hearts !== undefined && <Hearts count={hearts} className="size-3" />}
      {isNew && <span className="absolute -top-1 -right-1 rounded-full bg-[#d98a88] px-1.5 py-px text-[0.65rem] font-bold text-white">new</span>}
      {isFound && rarity && rarity !== "common" && <span aria-hidden="true" className={`absolute top-1.5 left-2 text-xs ${rarity === "rare" ? "text-[#a58fd0]" : "text-[#d3a552]"}`}>✦</span>}
    </button>
  );
}

function Frame({ children, tint }: { children: React.ReactNode; tint: string }) {
  return (
    <div className={`relative mx-auto grid h-40 w-full max-w-72 shrink-0 place-items-center rounded-[50%/46%] short:h-24 ${tint}`}>
      <svg viewBox="0 0 280 160" className="pointer-events-none absolute inset-0 size-full" preserveAspectRatio="none" aria-hidden="true">
        <ellipse cx="140" cy="80" rx="136" ry="76" fill="none" stroke="#d9c0a0" strokeWidth="1.5" strokeDasharray="2 5" strokeLinecap="round" />
      </svg>
      {children}
    </div>
  );
}

/** The right page while nothing has been found out about the chosen entry. */
function Unknown({ page }: { page: Page }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
      <Frame tint="bg-[#f3e4cd]/60">
        <EntryArt picture={page.picture} isHidden className="size-28 short:size-20" />
      </Frame>
      <h3 className="font-display text-2xl font-bold">Not found yet</h3>
      <p className="max-w-64 font-display text-lg leading-snug text-forest-soft italic">“{page.hint}”</p>
    </div>
  );
}

function Details({ details: { title, label, picture, description, rarity, found, facts, notes, collects, bond } }: { details: PageDetails }) {
  return (
    <>
      <Frame tint="bg-[radial-gradient(ellipse,#e3edd3_0%,#eef0dc_60%,#f6ecd9_100%)]">
        <EntryArt picture={picture} className="size-32 short:size-20" />
      </Frame>
      <header className="mt-3 text-center">
        <p className="text-sm text-forest-soft">
          {label}
          {rarity && rarity !== "common" && <span className="ml-2 rounded-full bg-dream px-2 py-0.5 text-xs font-bold text-forest">{RARITIES[rarity]}</span>}
        </p>
        <h3 className="font-display text-[1.7rem] leading-tight font-bold">{title}</h3>
        <p className="mt-0.5 text-sm text-[#7d6957]">{found}</p>
      </header>
      <Flourish className="mx-auto my-2 w-36" />
      <p className="text-center font-display text-[1.12rem] leading-snug">{description}</p>
      {facts.length > 0 && (
        <dl className="mt-4 grid gap-2.5">
          {facts.map((fact) => (
            <div key={fact.label} className="border-l-[3px] border-sage pl-3 leading-snug">
              <dt className="text-sm font-bold text-[#557a5e]">{fact.label}</dt>
              <dd>{fact.text}</dd>
            </div>
          ))}
        </dl>
      )}
      {bond && (
        <section aria-label="Friendship" className="mt-4 rounded-2xl bg-petal/25 px-4 py-3 leading-snug">
          <h4 className="flex flex-wrap items-center justify-between gap-x-3 font-display text-lg font-bold">
            {bond.label}
            <Hearts count={bond.hearts} className="size-5" />
          </h4>
          {bond.remembers.length > 0 && (
            <ul aria-label={`What ${title} remembers`} className="mt-1.5 grid gap-1">
              {bond.remembers.map((text) => (
                <li key={text} className="flex gap-2">
                  <span aria-hidden="true" className="text-[#b9605f]">♥</span>
                  {text}
                </li>
              ))}
            </ul>
          )}
          <dl className="mt-3 grid gap-2">
            <div>
              <dt className="text-sm font-bold text-[#8a4d4c]">Loves most</dt>
              <dd className="flex items-center gap-1.5">
                {bond.favouriteGift ? (
                  <>
                    <ItemArt item={bond.favouriteGift} className="size-7" /> {itemOf(bond.favouriteGift).name}
                  </>
                ) : "You have not found out yet. A gift might tell."}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-bold text-[#8a4d4c]">Friends</dt>
              <dd>
                {bond.friends.length + bond.strangers === 0
                  ? "Nobody in particular yet."
                  : [...bond.friends.map(({ name, isInseparable }) => (isInseparable ? `${name}, always` : name)), ...(bond.strangers > 0 ? ["somebody you have not met yet"] : [])].join(" · ")}
              </dd>
            </div>
          </dl>
        </section>
      )}
      {collects && (
        <section aria-label="What it gives" className="mt-4">
          <h4 className="text-sm font-bold text-[#557a5e]">What it gives</h4>
          <ul className="mt-1.5 flex flex-wrap gap-2">
            {collects.map(({ item, isCollected }) => (
              <li key={item} className={`flex items-center gap-1.5 rounded-full py-1 pr-3 pl-1.5 text-sm font-bold ${isCollected ? "bg-sage/45" : "border-2 border-dashed border-[#e4cfb2] text-[#7d6957]"}`}>
                <ItemArt item={item} className={`size-7 ${isCollected ? "" : "opacity-15 brightness-0"}`} />
                {isCollected ? itemOf(item).name : "Not collected yet"}
              </li>
            ))}
          </ul>
        </section>
      )}
      {notes && (
        <section aria-label={notes.title} className="mt-4 rounded-2xl bg-dream/40 px-4 py-3">
          <h4 className="font-display text-lg font-bold">{notes.title}</h4>
          <ul className="mt-1 grid gap-1.5 leading-snug">
            {notes.seen.map((text) => (
              <li key={text} className="flex gap-2">
                <span aria-hidden="true" className="text-[#9b86c8]">❀</span>
                {text}
              </li>
            ))}
          </ul>
          {notes.left > 0 && (
            <p className="mt-1.5 text-sm text-forest-soft">
              {notes.seen.length === 0 ? "Nothing written down yet." : `${notes.left} more to see.`} {notes.invitation}
            </p>
          )}
        </section>
      )}
    </>
  );
}

export function CategoryView({ subject, category }: { subject: Subject; category: DiscoveryCategory }) {
  const entry = useJournalStore((state) => state.entry);
  const [search, setSearch] = useState("");
  const [shown, setShown] = useState<Shown>("all");
  const { discoveries, creatures, journal: kept, bonds, friendships } = subject;
  const pages = useMemo(() => pagesOf({ discoveries, creatures, journal: kept, bonds, friendships }, category), [discoveries, creatures, kept, bonds, friendships, category]);
  const found = pages.filter(({ title }) => title !== null);

  const wanted = search.trim().toLowerCase();
  const matching = pages.filter(({ title }) => (shown === "all" || (shown === "found") === (title !== null)) && (!wanted || title?.toLowerCase().includes(wanted)));
  const groups = [...new Set(matching.map(({ group }) => group))];
  const chosen = pages.find(({ id }) => id === entry);
  // On a wide screen the right page is never blank while there is something to tell.
  const displayed = chosen ?? found.find(({ isNew }) => isNew) ?? found[0];
  const details = displayed && detailsOf(subject, displayed.id);

  const page = useRef<HTMLDivElement>(null);
  useEffect(() => void page.current?.scrollTo(0, 0), [displayed?.id]);

  return (
    <div className="flex h-full">
      <section aria-label={DISCOVERY_CATEGORIES[category]} className={`flex min-h-0 w-full flex-col sm:w-1/2 ${chosen ? "max-sm:hidden" : ""}`}>
        <div className="shrink-0 px-4 pt-4 sm:pr-8 sm:pl-7 short:pt-2.5">
          <h2 className="font-display text-[1.65rem] leading-tight font-bold">{DISCOVERY_CATEGORIES[category]}</h2>
          <p className="font-display text-forest-soft italic short:hidden">{INTRODUCTIONS[category].text}</p>
          <ProgressVine found={found.length} total={pages.length} label={`${found.length} of ${pages.length} found`} />
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search what you found"
              aria-label="Search what you found"
              className="h-9 min-w-36 flex-1 rounded-full border-2 border-[#ecdabf] bg-white/60 px-3.5 text-sm placeholder:text-[#7d6957]"
            />
            <div role="group" aria-label="Show" className="flex gap-1">
              {(Object.keys(SHOWN) as Shown[]).map((id) => (
                <button key={id} type="button" aria-pressed={shown === id} onClick={() => setShown(id)} className="h-9 rounded-full px-3 text-sm font-bold transition-colors hover:bg-parchment-deep/60 aria-pressed:bg-sage/50">
                  {SHOWN[id]}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-1 min-h-0 flex-1 overflow-y-auto px-4 pb-5 sm:pr-8 sm:pl-7">
          {found.length === 0 && shown !== "hidden" && !wanted && <p className="mt-3 rounded-2xl bg-sage/25 px-4 py-3 leading-snug">{INTRODUCTIONS[category].empty}</p>}
          {matching.length === 0 && (
            <div className="grid justify-items-center gap-2 px-4 py-10 text-center">
              <EntryArt picture={{ of: "mystery" }} className="size-20" />
              <p className="font-display text-lg">{shown === "hidden" && !wanted ? "You have found everything on these pages." : "Nothing in the journal goes by that name."}</p>
            </div>
          )}
          {groups.map((group) => (
            <section key={group} aria-label={group} className="mt-3.5">
              <h3 className="mb-1.5 flex items-center gap-2 font-display text-[1.05rem] font-bold text-[#557a5e] after:h-px after:flex-1 after:bg-[#e4cfb2]">{group}</h3>
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(5.9rem,1fr))] gap-2.5">
                {matching.filter((item) => item.group === group).map((item) => (
                  <li key={item.id}>
                    <Card page={item} isChosen={item.id === displayed?.id} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </section>

      <article aria-label="Open page" className={`min-h-0 w-full flex-col sm:flex sm:w-1/2 ${chosen ? "flex" : "hidden"}`}>
        <button type="button" onClick={() => journal.show(null)} className="mx-3 mt-3 shrink-0 self-start rounded-full bg-parchment-deep/70 px-4 py-1.5 text-sm font-bold sm:hidden">
          <span aria-hidden="true">← </span>Back to {DISCOVERY_CATEGORIES[category]}
        </button>
        <div ref={page} className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:pt-6 sm:pr-7 sm:pl-9">
          <div key={displayed?.id} className="flex min-h-full animate-page flex-col">
            {details ? <Details details={details} /> : displayed ? <Unknown page={displayed} /> : (
              <div className="grid flex-1 place-content-center justify-items-center gap-3 text-center">
                <EntryArt picture={{ of: "mystery" }} className="size-28" />
                <p className="max-w-60 font-display text-lg leading-snug text-forest-soft italic">This page is waiting for you to find something.</p>
              </div>
            )}
          </div>
        </div>
      </article>
    </div>
  );
}
