import { useState } from "react";
import { ItemArt } from "@/components/ui/item-art";
import { isUnlocked, readinessOf, requirementsOf } from "@/game/crafting/crafting";
import { type Recipe, RECIPE_CATEGORIES, type RecipeCategory, recipeById, RECIPES } from "@/game/crafting/recipes";
import { countOf, type Inventory } from "@/game/items/inventory";
import { itemOf } from "@/game/items/items";
import { isDecorationId } from "@/game/placement/decorations";
import type { Journal } from "@/game/discovery/milestones";
import type { Discovery } from "@/game/discovery/discoveries";
import { beginPlacing } from "@/store/placement-store";
import { worldActions } from "@/store/world-actions";

interface Bench {
  inventory: Inventory;
  discoveries: readonly Discovery[];
  journal: Journal;
}

const WHY_NOT = { "missing-ingredients": "You need a little more for this.", full: "There is no pocket free for it.", locked: "You don’t know how to make this yet." } as const;

function RecipeDetails({ recipe, bench }: { recipe: Recipe; bench: Bench }) {
  const [made, setMade] = useState(0);
  const { item, count } = recipe.output;
  const readiness = readinessOf(bench, recipe);
  const owned = countOf(bench.inventory, item);

  if (readiness === "locked") {
    return (
      <section aria-label="Unknown recipe" className="flex animate-settle gap-4 sm:flex-col sm:gap-3">
        <div className="grid size-20 shrink-0 place-items-center rounded-3xl bg-dream/50 sm:h-36 sm:w-full short:sm:h-20">
          <ItemArt item={item} className="size-16 opacity-60 brightness-0 sm:size-28 short:sm:size-16" />
        </div>
        <div>
          <h3 className="font-display text-xl leading-tight font-bold">Not known yet</h3>
          <p className="mt-2 leading-snug">{recipe.unlock?.hint}</p>
        </div>
      </section>
    );
  }

  const make = () => {
    if (worldActions()?.craft(recipe.id).ok) setMade((times) => times + 1);
  };

  return (
    <section aria-label={recipe.name} className="flex animate-settle flex-col gap-3">
      <div className="flex gap-4 sm:flex-col sm:gap-3">
        <div className="grid size-16 shrink-0 place-items-center rounded-3xl bg-parchment-deep/60 sm:h-32 sm:w-full short:hidden">
          <ItemArt key={made} item={item} className={`size-13 sm:size-26 ${made > 0 ? "animate-made" : ""}`} />
        </div>
        <div className="min-w-0">
          <h3 className="font-display text-xl leading-tight font-bold">
            {recipe.name}
            {count > 1 && <span className="ml-1.5 text-base text-forest-soft">× {count}</span>}
          </h3>
          <p className="mt-1 leading-snug">{recipe.description}</p>
        </div>
      </div>
      <ul aria-label="Ingredients" className="flex flex-col gap-1">
        {requirementsOf(recipe, bench.inventory).map(({ item: part, needed, owned: have }) => (
          <li key={part} className={`flex items-center gap-2.5 rounded-xl px-2 py-1 max-sm:py-0.5 ${have >= needed ? "bg-sage/30" : "bg-parchment-deep/50"}`}>
            <ItemArt item={part} className={`size-8 ${have >= needed ? "" : "opacity-55"}`} />
            <span className="flex-1 text-sm">{itemOf(part).name}</span>
            <span className="text-sm font-bold tabular-nums">
              {have} / {needed}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={readiness !== "ready"}
          onClick={make}
          className="rounded-full bg-forest px-6 py-2 text-sm font-bold text-parchment transition-transform duration-200 enabled:hover:-translate-y-0.5 disabled:bg-parchment-deep disabled:text-forest-soft"
        >
          Make
        </button>
        {owned > 0 && isDecorationId(item) && (
          <button type="button" onClick={() => beginPlacing(item)} className="rounded-full bg-lavender px-5 py-2 text-sm font-bold transition-transform duration-200 hover:-translate-y-0.5">
            Place it
          </button>
        )}
      </div>
      <p role="status" className="min-h-5 text-sm text-forest-soft">
        {made > 0 ? `Made and packed away. You have ${owned}.` : readiness === "ready" ? (owned > 0 ? `You have ${owned}.` : "") : WHY_NOT[readiness]}
      </p>
    </section>
  );
}

export function CraftingView({ inventory, discoveries, journal, chosen, onChoose }: Bench & { chosen: string; onChoose: (id: string) => void }) {
  const bench = { inventory, discoveries, journal };
  const recipe = recipeById(chosen) ?? RECIPES[0]!;
  return (
    <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-2 pb-6 sm:px-7">
        {(Object.entries(RECIPE_CATEGORIES) as [RecipeCategory, string][]).map(([category, label]) => (
          <section key={category} aria-label={label} className="mb-4">
            <h3 className="mb-1.5 text-sm font-bold text-forest-soft">{label}</h3>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2.5">
              {RECIPES.filter((other) => other.category === category).map((other) => {
                const isKnown = isUnlocked(other, bench);
                const isReady = isKnown && readinessOf(bench, other) === "ready";
                return (
                  <li key={other.id}>
                    <button
                      type="button"
                      aria-pressed={other.id === recipe.id}
                      onClick={() => onChoose(other.id)}
                      className="group relative flex h-full w-full flex-col items-center gap-1 rounded-2xl bg-parchment-deep/50 px-1.5 pt-2.5 pb-2 transition-[background-color,box-shadow] duration-200 hover:bg-parchment-deep aria-pressed:bg-white/70 aria-pressed:shadow-[inset_0_0_0_2.5px_var(--color-moss)]"
                    >
                      <ItemArt item={other.output.item} className={`size-13 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-108 ${isKnown ? (isReady ? "" : "opacity-55") : "opacity-30 brightness-0"}`} />
                      <span className="text-center text-[0.8rem] leading-tight font-bold">{isKnown ? other.name : "Not known yet"}</span>
                      {isReady && (
                        <span className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-moss text-white" title="You have everything for this">
                          <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="Ready to make" role="img">
                            <path d="m2.5 6.5 2.5 2.5 4.5-5.5" />
                          </svg>
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <aside className="shrink-0 overflow-y-auto border-parchment-deep px-5 py-4 max-sm:max-h-[60%] max-sm:border-t sm:w-72 sm:border-l sm:py-1 sm:pr-7 sm:pb-5 sm:pl-6">
        <RecipeDetails key={recipe.id} recipe={recipe} bench={bench} />
      </aside>
    </div>
  );
}
