import { useState } from "react";
import { ItemArt } from "@/components/ui/item-art";
import { RECIPES } from "@/game/crafting/recipes";
import { countOf, inCategory, type Inventory, POCKETS } from "@/game/items/inventory";
import { ITEM_CATEGORIES, type ItemCategory, type ItemId, itemOf, RARITIES } from "@/game/items/items";
import { isDecorationId } from "@/game/placement/decorations";
import { beginPlacing } from "@/store/placement-store";

type Filter = ItemCategory | "all";
const FILTERS = [["all", "Everything"], ...Object.entries(ITEM_CATEGORIES)] as [Filter, string][];

/** Where to look for things of each category, for when there are none yet. */
const HINTS: Record<Filter, string> = {
  all: "Pick some flowers, or look under a tree. Whatever you can take has a Collect or Gather button.",
  seeds: "Daisies drop a few seeds, firs drop cones, and an open sunflower has plenty.",
  flowers: "Daisies, tulips, lavender and bluebells grow in drifts all over the island.",
  mushrooms: "Red toadstools like the shade. Glowcaps are easiest to spot after dark.",
  materials: "Look under the trees for wood, around the rocks for stones, and by the pond for reeds.",
  discoveries: "The old blossom tree lets go of a petal now and then. A grown moonbell gathers dew.",
  crafted: "Nothing made yet. Open Crafting to see what you could build.",
};

function Empty({ filter }: { filter: Filter }) {
  return (
    <div className="col-span-full flex flex-col items-center gap-3 px-6 py-10 text-center">
      <svg viewBox="0 0 96 64" className="w-28" aria-hidden="true">
        <ellipse cx="48" cy="56" rx="38" ry="5" fill="#efdac2" />
        <path d="M30 28h36l3 24a4 4 0 0 1-4 4H31a4 4 0 0 1-4-4Z" fill="#e3c39d" />
        <path d="M38 28v-5a10 10 0 0 1 20 0v5" stroke="#cfa682" strokeWidth="3" fill="none" />
        <path d="M29 34c8 9 30 9 38 0" stroke="#cfa682" strokeWidth="2.5" fill="none" />
        <path d="M76 56c0-10 3-15 8-19M76 50c-3-4-6-5-9-5" stroke="#8fae88" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        <circle cx="85" cy="35" r="4" fill="#e8afaf" />
      </svg>
      <p className="font-display text-lg font-bold">{filter === "all" ? "Your satchel is empty" : "Nothing here yet"}</p>
      <p className="max-w-xs text-sm leading-relaxed text-forest-soft">{HINTS[filter]}</p>
    </div>
  );
}

function Details({ item, inventory, onShowRecipe }: { item: ItemId; inventory: Inventory; onShowRecipe: (id: string) => void }) {
  const { name, category, description, rarity = "common" } = itemOf(item);
  const uses = RECIPES.filter(({ ingredients }) => ingredients.some((part) => part.item === item));
  return (
    <section key={item} aria-label={name} className="flex animate-settle gap-4 sm:flex-col sm:gap-3">
      <div className="grid size-20 shrink-0 place-items-center rounded-3xl bg-parchment-deep/60 sm:h-36 sm:w-full short:sm:h-20">
        <ItemArt item={item} className="size-16 sm:size-28 short:sm:size-16" />
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-xl leading-tight font-bold">{name}</h3>
        <p className="mt-0.5 text-sm text-forest-soft">
          {ITEM_CATEGORIES[category]}
          {rarity !== "common" && <span className="ml-2 rounded-full bg-dream px-2 py-0.5 text-xs font-bold text-forest">{RARITIES[rarity]}</span>}
        </p>
        <p className="mt-2 leading-snug">{description}</p>
        <p className="mt-2 text-sm font-bold">You have {countOf(inventory, item)}.</p>
        {isDecorationId(item) && (
          <button type="button" onClick={() => beginPlacing(item)} className="mt-3 rounded-full bg-forest px-5 py-2 text-sm font-bold text-parchment transition-transform duration-200 hover:-translate-y-0.5">
            Place on the island
          </button>
        )}
        {uses.length > 0 && (
          <div className="mt-3">
            <p className="text-sm text-forest-soft">Used for</p>
            <ul className="mt-1 flex flex-wrap gap-1.5">
              {uses.map(({ id, name: recipe }) => (
                <li key={id}>
                  <button type="button" onClick={() => onShowRecipe(id)} className="rounded-full bg-sage/45 px-3 py-0.5 text-sm font-bold transition-colors hover:bg-sage">
                    {recipe}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

export function ThingsView({ inventory, onShowRecipe }: { inventory: Inventory; onShowRecipe: (id: string) => void }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [chosen, setChosen] = useState<ItemId | null>(null);
  const shown = inCategory(inventory, filter);
  const item = shown.some((stack) => stack.item === chosen) ? chosen : (shown[0]?.item ?? null);

  return (
    <>
      <div role="group" aria-label="Show" className="flex shrink-0 gap-1.5 overflow-x-auto px-5 pt-1 pb-3 [scrollbar-width:none] sm:px-7">
        {FILTERS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-bold transition-colors ${filter === id ? "bg-moss text-white" : "bg-parchment-deep/60 hover:bg-parchment-deep"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-1 pb-5 sm:px-7">
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(4.75rem,1fr))] gap-2.5">
            {shown.map((stack, i) => (
              <li key={i}>
                <button
                  type="button"
                  aria-label={`${itemOf(stack.item).name}, ${stack.count}`}
                  aria-pressed={stack.item === item}
                  onClick={() => setChosen(stack.item)}
                  className="group relative grid aspect-square w-full place-items-center rounded-2xl bg-parchment-deep/50 transition-[background-color,box-shadow] duration-200 hover:bg-parchment-deep aria-pressed:bg-white/70 aria-pressed:shadow-[inset_0_0_0_2.5px_var(--color-moss)]"
                >
                  <ItemArt item={stack.item} className="size-13 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-108" />
                  <span className="absolute right-1.5 bottom-1 min-w-6 rounded-full bg-parchment px-1.5 text-center text-xs font-bold tabular-nums">{stack.count}</span>
                </button>
              </li>
            ))}
            {shown.length === 0 && <Empty filter={filter} />}
          </ul>
        </div>
        <aside className="shrink-0 overflow-y-auto border-parchment-deep px-5 py-4 max-sm:max-h-[45%] max-sm:border-t sm:w-72 sm:border-l sm:py-1 sm:pr-7 sm:pl-6">
          {item ? <Details item={item} inventory={inventory} onShowRecipe={onShowRecipe} /> : <p className="text-sm text-forest-soft max-sm:hidden">Choose something to have a closer look at it.</p>}
        </aside>
      </div>
      <p className="shrink-0 px-5 pb-4 text-sm text-forest-soft sm:px-7">
        {inventory.length} of {POCKETS} pockets filled
      </p>
    </>
  );
}
