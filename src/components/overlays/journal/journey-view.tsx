import type { Decoration } from "@/game/placement/decorations";
import { DISCOVERY_CATEGORIES, type DiscoveryCategory } from "@/game/discovery/definitions";
import { has } from "@/game/discovery/discoveries";
import { COVER_IDS, COVERS, type CoverId, isCoverUnlocked, isReached, MILESTONE_IDS, type MilestoneId, milestoneOf, progressOf, rewardsOf } from "@/game/discovery/milestones";
import { describeMoment, type Subject, tallyOf } from "@/game/discovery/pages";
import { journal } from "@/store/journal-store";
import { worldActions } from "@/store/world-actions";
import { EntryArt, ILLUSTRATIONS } from "./art";
import { Flourish } from "./ornaments";

const EMBLEMS = { "first-steps": "path-lantern", "little-botanist": "sunflower", "creature-friend": "mossling", "curious-explorer": "glowcap", "little-artisan": "wooden-planter", "good-neighbour": "friendship", "garden-keeper": "flower-pot", "moon-wanderer": "starflower" } as const satisfies Record<MilestoneId, string>;
const COVER_COLORS: Record<CoverId, string> = { moss: "#6f9377", meadow: "#c08f86", moonlit: "#8f80b8", rosy: "#c97f8a", starlit: "#5f79a6" };

function Milestone({ id, subject, decorations }: { id: MilestoneId; subject: Subject; decorations: readonly Decoration[] }) {
  const { title, description, reached, rewards } = milestoneOf(id);
  const { count, goal, isReached: isDone } = progressOf({ ...subject, decorations }, id);
  const completed = subject.journal.milestones.find((milestone) => milestone.id === id);
  return (
    <li className={`flex gap-3.5 rounded-3xl p-3 pr-4 ${isDone ? "bg-white/75 shadow-[0_2px_8px_-3px_rgb(120_90_60/0.35)]" : "border-2 border-dashed border-[#e4cfb2]"}`} data-milestone={id} data-reached={isDone}>
      <span className={`grid size-14 shrink-0 place-items-center rounded-2xl ${isDone ? "bg-sage/40" : "bg-parchment-deep/35"}`}>
        <EntryArt picture={{ of: EMBLEMS[id] }} isHidden={!isDone} className="size-11" />
      </span>
      <div className="min-w-0 flex-1 leading-snug">
        <h4 className="font-display text-lg leading-tight font-bold">{title}</h4>
        <p className="text-sm text-forest-soft">{isDone ? reached : description}</p>
        {isDone ? (
          <ul className="mt-1.5 grid gap-0.5 text-sm font-bold">
            {rewards.map((reward) => (
              <li key={reward.id}>
                <span aria-hidden="true" className="text-[#9b86c8]">✦ </span>
                {reward.label}
              </li>
            ))}
            {completed && <li className="font-normal text-[#7d6957]">{describeMoment(completed)}</li>}
          </ul>
        ) : (
          <div className="mt-1.5 flex items-center gap-1" role="img" aria-label={`${count} of ${goal}`}>
            {Array.from({ length: goal }, (_, i) => (
              <span key={i} className={`h-2.5 w-2.5 rounded-[60%_10%] ${i < count ? "bg-moss" : "bg-[#ead8bd]"}`} />
            ))}
          </div>
        )}
      </div>
    </li>
  );
}

function Drawing({ id, subject }: { id: keyof typeof ILLUSTRATIONS; subject: Subject }) {
  return <figure className="rounded-2xl bg-white/70 p-3 shadow-[0_2px_8px_-3px_rgb(120_90_60/0.35)]">{ILLUSTRATIONS[id]((plant) => has(subject.discoveries, `plant:${plant}`))}</figure>;
}

/** The first pages: whose journal it is, how it has grown, and what has been achieved along the way. */
export function JourneyView({ subject, decorations, islandName }: { subject: Subject; decorations: readonly Decoration[]; islandName: string }) {
  const { journal: kept } = subject;
  const [first, ...others] = rewardsOf(kept).flatMap((reward) => (reward.type === "illustration" ? [reward.id] : []));
  const titles = MILESTONE_IDS.filter((id) => isReached(kept, id));
  const covers = COVER_IDS.filter((id) => isCoverUnlocked(kept, id));

  return (
    <div className="flex h-full max-sm:flex-col max-sm:overflow-y-auto">
      <section aria-label="First page" className="px-5 pt-6 pb-4 sm:h-full sm:w-1/2 sm:overflow-y-auto sm:pr-9 sm:pl-8">
        <div className="text-center">
          <p className="font-display text-lg text-forest-soft italic">The field journal of</p>
          <h2 className="font-display text-4xl leading-tight font-bold">{islandName}</h2>
          {kept.title && <p className="mt-1 font-display text-lg">kept by a {milestoneOf(kept.title).title === "First Steps" ? "Wanderer" : milestoneOf(kept.title).title}</p>}
          <Flourish className="mx-auto mt-2 w-44" />
        </div>

        <div className="mt-4">
          {first ? (
            <Drawing id={first} subject={subject} />
          ) : (
            <div className="grid justify-items-center gap-2 rounded-3xl border-2 border-dashed border-[#e4cfb2] px-6 py-7 text-center">
              <EntryArt picture={{ of: "mystery" }} className="size-16" />
              <p className="max-w-60 font-display leading-snug text-forest-soft italic">There is room for a drawing here, once you know the island a little.</p>
            </div>
          )}
        </div>

        <ul className="mt-5 grid gap-x-5 gap-y-1">
          {(Object.keys(DISCOVERY_CATEGORIES) as DiscoveryCategory[]).map((category) => {
            const { found, total } = tallyOf(subject, category);
            return (
              <li key={category}>
                <button type="button" onClick={() => journal.turnTo(category)} className="flex w-full items-baseline gap-2 rounded-lg px-1.5 py-0.5 text-left transition-colors hover:bg-parchment-deep/50">
                  <span className="min-w-0 flex-1 truncate font-display text-[1.05rem]">{DISCOVERY_CATEGORIES[category]}</span>
                  <span className="shrink-0 text-sm font-bold whitespace-nowrap tabular-nums">{found} of {total}</span>
                </button>
              </li>
            );
          })}
        </ul>

        {titles.length > 0 && (
          <fieldset className="mt-5">
            <legend className="text-sm font-bold text-[#557a5e]">Kept by</legend>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {([null, ...titles] as const).map((id) => (
                <button key={id ?? "none"} type="button" aria-pressed={kept.title === id} onClick={() => worldActions()?.dressJournal({ title: id })} className="rounded-full bg-parchment-deep/50 px-3 py-1 text-sm font-bold transition-colors hover:bg-parchment-deep aria-pressed:bg-dream">
                  {id === null ? "No title" : id === "first-steps" ? "Wanderer" : milestoneOf(id).title}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {covers.length > 1 && (
          <fieldset className="mt-4">
            <legend className="text-sm font-bold text-[#557a5e]">Cover</legend>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {covers.map((id) => (
                <button key={id} type="button" aria-pressed={kept.cover === id} onClick={() => worldActions()?.dressJournal({ cover: id })} className="flex items-center gap-2 rounded-full bg-parchment-deep/50 py-1 pr-3 pl-1.5 text-sm font-bold transition-colors hover:bg-parchment-deep aria-pressed:bg-dream">
                  <span className="size-5 rounded-full" style={{ background: COVER_COLORS[id] }} />
                  {COVERS[id]}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {others.length > 0 && (
          <div className="mt-5 grid gap-3">
            {others.map((id) => (
              <Drawing key={id} id={id} subject={subject} />
            ))}
          </div>
        )}
      </section>

      <section aria-label="Milestones" className="px-5 pt-6 pb-6 sm:h-full sm:w-1/2 sm:overflow-y-auto sm:pr-7 sm:pl-9">
        <h3 className="font-display text-2xl leading-tight font-bold">Along the way</h3>
        <p className="font-display text-forest-soft italic">Nothing here is urgent. It comes by itself.</p>
        <ul className="mt-3 grid gap-2.5">
          {MILESTONE_IDS.map((id) => (
            <Milestone key={id} id={id} subject={subject} decorations={decorations} />
          ))}
        </ul>
      </section>
    </div>
  );
}
