import React, { useState } from 'react';
import { Check, Eye, RotateCw, ShoppingBag } from 'lucide-react';
import {
  ProductShowcase3D,
  type ShowcaseAngle,
  type ShowcaseProductSpec,
} from '../three/ProductShowcase3D';
import type { AmbienceMode, GrindOption, MenuItem } from '../types/cafe';
import { ErrorBoundary } from './ErrorBoundary';

interface RoasteryShowcaseSectionProps {
  ambienceMode: AmbienceMode;
  menuItems: MenuItem[];
  onAddToBag: (item: MenuItem, grind?: GrindOption) => void;
}

const SHOWCASE_PRODUCTS: Array<
  ShowcaseProductSpec & {
    menuId: string;
    description: string;
    supportsGrind: boolean;
  }
> = [
  {
    id: 'guji',
    menuId: 'roastery-guji-lot-04',
    kind: 'bag',
    supportsGrind: true,
    description:
      'High-elevation washed Guji roasted in small 12kg batches in Le Marais. Flip to the back label for our barista pour-over ratio.',
    labelInfo: {
      title: 'Ethiopia Guji',
      origin: 'Uraga · 2,150m Washed',
      roast: 'Light-Medium',
      notes: 'Jasmine · White Peach · Honey',
      ratio: '18g : 288g · 93°C · 2m45s',
      accentHex: '#B85435',
    },
  },
  {
    id: 'house',
    menuId: 'roastery-paris-no-3',
    kind: 'bag',
    supportsGrind: true,
    description:
      'Our flagship Parisian espresso blend. Syrupy dark cacao body calibrated for 9-bar extraction and steamed Normandy milk.',
    labelInfo: {
      title: 'Paris Blend No. 3',
      origin: 'Huila & Mogiana',
      roast: 'Medium Espresso',
      notes: 'Dark Cacao · Almond · Fig',
      ratio: '19g : 38g · 93.5°C · 28s',
      accentHex: '#1C1714',
    },
  },
  {
    id: 'pastry',
    menuId: 'patisserie-croissant-beurre',
    kind: 'pastry',
    supportsGrind: false,
    description:
      'Inspect our hand-laminated patisserie on the Carrara marble & brushed-brass cake stand.',
    labelInfo: {
      title: 'Croissant au Beurre',
      origin: 'Isigny AOP Butter',
      roast: '27 Layers',
      notes: 'Cultured Butter · Brioche',
      ratio: 'Baked 07:00 & 11:00',
      accentHex: '#C59B48',
    },
  },
];

const GRINDS: GrindOption[] = ['Whole Bean', 'Espresso', 'Pour Over'];

export const RoasteryShowcaseSection: React.FC<RoasteryShowcaseSectionProps> = ({
  ambienceMode,
  menuItems,
  onAddToBag,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [angle, setAngle] = useState<ShowcaseAngle>('front');
  const [autoSpin, setAutoSpin] = useState(true);
  const [grind, setGrind] = useState<GrindOption>('Whole Bean');
  const [added, setAdded] = useState(false);

  const activeSpec = SHOWCASE_PRODUCTS[selectedIdx];
  const matchedMenu =
    menuItems.find((m) => m.id === activeSpec.menuId) ?? {
      id: activeSpec.menuId,
      name: activeSpec.labelInfo.title,
      category: activeSpec.kind === 'bag' ? 'roastery' : 'patisserie',
      description: activeSpec.description,
      price: activeSpec.kind === 'bag' ? 22 : 5.25,
      inStock: true,
      supportsGrind: activeSpec.supportsGrind,
    };

  const handleAdd = (): void => {
    if (!matchedMenu.inStock) return;
    onAddToBag(
      matchedMenu,
      activeSpec.supportsGrind ? grind : undefined,
    );
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1200);
  };

  return (
    <section
      id="roastery"
      className="hairline-border scroll-mt-24 border-t py-16"
    >
      <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="tabular-mono text-xs tracking-[0.2em] text-terracotta uppercase">
            03 · 360° Roastery &amp; Cake Stand
          </p>
          <h2 className="font-display mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">
            Inspect Every Harvest &amp; Recipe
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          {SHOWCASE_PRODUCTS.map((prod, idx) => (
            <button
              key={prod.id}
              type="button"
              onClick={() => {
                setSelectedIdx(idx);
                setAngle('front');
              }}
              className={`rounded-full px-4 py-2 text-xs font-medium transition-colors ${
                selectedIdx === idx
                  ? 'bg-terracotta text-alabaster'
                  : 'hairline-border border bg-white text-stone-muted hover:border-gold dark:bg-surface-dark dark:text-stone-light'
              }`}
            >
              {prod.labelInfo.title}
            </button>
          ))}
        </div>
      </div>

      <div className="grid items-center gap-8 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <ErrorBoundary fallbackTitle="360° Viewer Paused">
            <ProductShowcase3D
              product={activeSpec}
              ambienceMode={ambienceMode}
              activeAngle={angle}
              autoSpin={autoSpin}
            />
          </ErrorBoundary>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'front', label: 'Front' },
                  { id: 'back', label: 'Back Label' },
                  { id: 'top', label: 'Top' },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setAutoSpin(false);
                    setAngle(preset.id);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    angle === preset.id && !autoSpin
                      ? 'border border-gold bg-gold/20 text-espresso dark:text-alabaster'
                      : 'hairline-border border bg-white text-stone-muted hover:text-espresso dark:bg-surface-dark dark:text-stone-light'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  {preset.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setAutoSpin((s) => !s)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                autoSpin
                  ? 'bg-espresso text-alabaster dark:bg-gold dark:text-espresso'
                  : 'hairline-border border bg-white text-stone-muted dark:bg-surface-dark dark:text-stone-light'
              }`}
            >
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              Auto-Spin {autoSpin ? 'On' : 'Off'}
            </button>
          </div>
        </div>

        <div className="hairline-border space-y-6 rounded-3xl border bg-white p-6 sm:p-8 lg:col-span-5 dark:bg-surface-dark">
          <div>
            <p className="tabular-mono text-xs text-gold uppercase">
              {activeSpec.labelInfo.origin} · {activeSpec.labelInfo.roast}
            </p>
            <h3 className="font-display mt-2 text-3xl font-semibold text-espresso dark:text-alabaster">
              {matchedMenu.name}
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-stone-muted dark:text-stone-light">
              {activeSpec.description}
            </p>
          </div>

          <div className="hairline-border space-y-2 rounded-2xl border bg-alabaster p-4 dark:bg-slate-espresso">
            <span className="tabular-mono block text-[11px] text-stone-muted uppercase dark:text-stone-light">
              Brew / Bakery Specification
            </span>
            <p className="tabular-mono text-sm font-medium text-espresso dark:text-alabaster">
              {activeSpec.labelInfo.ratio}
            </p>
            <p className="text-xs text-stone-muted dark:text-stone-light">
              Notes: {activeSpec.labelInfo.notes}
            </p>
          </div>

          {activeSpec.supportsGrind && (
            <div>
              <span className="text-xs font-semibold text-stone-muted uppercase dark:text-stone-light">
                Select Grind
              </span>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {GRINDS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGrind(g)}
                    className={`rounded-xl px-2.5 py-2 text-xs font-medium transition-colors ${
                      grind === g
                        ? 'border border-gold bg-gold/20 text-espresso dark:text-alabaster'
                        : 'hairline-border border text-stone-muted hover:text-espresso dark:text-stone-light'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="hairline-border flex items-center justify-between border-t pt-5">
            <div>
              <span className="block text-[11px] text-stone-muted uppercase dark:text-stone-light">
                Salon Price
              </span>
              <span className="tabular-mono text-2xl font-semibold text-espresso dark:text-alabaster">
                ${matchedMenu.price.toFixed(2)}
              </span>
            </div>

            <button
              type="button"
              disabled={!matchedMenu.inStock}
              onClick={handleAdd}
              className="inline-flex items-center gap-2 rounded-full bg-terracotta px-6 py-3 text-sm font-medium text-alabaster transition-colors hover:bg-terracotta-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {added ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Added to Bag
                </>
              ) : (
                <>
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  {matchedMenu.inStock ? 'Add to Bag' : 'Sold Out'}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
