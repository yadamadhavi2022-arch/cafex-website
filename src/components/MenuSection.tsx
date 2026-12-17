import React, { useMemo, useState } from 'react';
import { Check, Plus, ShoppingBag } from 'lucide-react';
import type { GrindOption, MenuCategory, MenuItem } from '../types/cafe';

interface MenuSectionProps {
  items: MenuItem[];
  onAddToBag: (item: MenuItem, grind?: GrindOption) => void;
}

const CATEGORIES: Array<{ id: 'all' | MenuCategory; label: string }> = [
  { id: 'all', label: 'All Offerings' },
  { id: 'espresso', label: 'Espresso Bar' },
  { id: 'patisserie', label: 'Patisserie' },
  { id: 'roastery', label: 'Roastery' },
  { id: 'merch', label: 'Atelier Objects' },
];

const GRIND_OPTIONS: GrindOption[] = ['Whole Bean', 'Espresso', 'Pour Over'];

export const MenuSection: React.FC<MenuSectionProps> = ({
  items,
  onAddToBag,
}) => {
  const [activeCategory, setActiveCategory] = useState<'all' | MenuCategory>(
    'all',
  );
  const [grindSelection, setGrindSelection] = useState<
    Record<string, GrindOption>
  >({});
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    if (activeCategory === 'all') return items;
    return items.filter((item) => item.category === activeCategory);
  }, [items, activeCategory]);

  const handleQuickAdd = (item: MenuItem): void => {
    if (!item.inStock) return;
    const grind = item.supportsGrind
      ? grindSelection[item.id] ?? 'Whole Bean'
      : undefined;
    onAddToBag(item, grind);
    setJustAddedId(item.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === item.id ? null : curr));
    }, 1100);
  };

  return (
    <section id="menu" className="scroll-mt-24 py-16">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <p className="tabular-mono text-xs tracking-[0.2em] text-terracotta uppercase">
            01 · Carte du Jour
          </p>
          <h2 className="font-display mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">
            Patisserie &amp; Espresso Menu
          </h2>
          <p className="mt-2 max-w-xl text-sm text-stone-muted dark:text-stone-light">
            Live availability synced with our Le Marais pastry counter and
            roastery bar.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Menu Categories"
          className="flex flex-wrap gap-2"
        >
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveCategory(cat.id)}
                className={`rounded-full px-4 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-terracotta text-alabaster'
                    : 'hairline-border border bg-white text-stone-muted hover:border-gold hover:text-espresso dark:bg-surface-dark dark:text-stone-light dark:hover:text-alabaster'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {filteredItems.map((item) => {
          const selectedGrind = grindSelection[item.id] ?? 'Whole Bean';
          const added = justAddedId === item.id;
          return (
            <article
              key={item.id}
              className="hairline-border flex flex-col justify-between rounded-2xl border bg-white p-6 transition-shadow hover:shadow-md dark:bg-surface-dark"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <span className="tabular-mono text-[11px] tracking-wider text-gold uppercase">
                    {item.category}
                  </span>
                  <span className="tabular-mono text-base font-semibold text-espresso dark:text-alabaster">
                    ${item.price.toFixed(2)}
                  </span>
                </div>

                <h3 className="font-display mt-2 text-2xl font-semibold text-espresso dark:text-alabaster">
                  {item.name}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-muted dark:text-stone-light">
                  {item.description}
                </p>

                {item.tastingNotes && item.tastingNotes.length > 0 && (
                  <p className="tabular-mono mt-3 text-[11px] text-stone-muted dark:text-stone-light">
                    {item.tastingNotes.join(' · ')}
                  </p>
                )}

                {item.supportsGrind && (
                  <div className="mt-4">
                    <span className="block text-[11px] font-medium text-stone-muted dark:text-stone-light">
                      Grind Selection
                    </span>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {GRIND_OPTIONS.map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() =>
                            setGrindSelection((prev) => ({
                              ...prev,
                              [item.id]: g,
                            }))
                          }
                          className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            selectedGrind === g
                              ? 'border border-gold bg-gold/15 text-espresso dark:text-alabaster'
                              : 'hairline-border border text-stone-muted hover:text-espresso dark:text-stone-light'
                          }`}
                        >
                          {g}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="hairline-border mt-6 flex items-center justify-between border-t pt-4">
                <span
                  className={`tabular-mono text-xs font-medium ${
                    item.inStock ? 'text-stone-muted dark:text-stone-light' : 'text-terracotta'
                  }`}
                >
                  {item.inStock ? 'Available Today' : 'Sold Out'}
                </span>

                <button
                  type="button"
                  disabled={!item.inStock}
                  onClick={() => handleQuickAdd(item)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition-colors ${
                    !item.inStock
                      ? 'cursor-not-allowed bg-stone-muted/20 text-stone-muted'
                      : added
                        ? 'bg-gold text-espresso'
                        : 'bg-terracotta text-alabaster hover:bg-terracotta-hover'
                  }`}
                >
                  {added ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Added
                    </>
                  ) : item.inStock ? (
                    <>
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Add to Bag
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                      Sold Out
                    </>
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
