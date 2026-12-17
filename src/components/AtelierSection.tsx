import React, { useMemo, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import {
  DrinkCustomizer3D,
  type DrinkSize,
  type DrinkVessel,
  type DrinkVisualConfig,
} from '../three/DrinkCustomizer3D';
import type { AmbienceMode, CartItem } from '../types/cafe';
import { ErrorBoundary } from './ErrorBoundary';

interface AtelierSectionProps {
  ambienceMode: AmbienceMode;
  onAddCustomDrink: (item: CartItem) => void;
}

const BASES = [
  { id: 'espresso', label: 'Double Espresso', hex: '#3d2213', price: 5.5 },
  { id: 'matcha', label: 'Uji Matcha', hex: '#52783e', price: 6.5 },
  { id: 'cacao', label: 'Valrhona Cacao', hex: '#381e17', price: 6.25 },
  { id: 'chai', label: 'Spiced Chai', hex: '#7c4824', price: 6.0 },
] as const;

const MILKS = [
  { id: 'black', label: 'Pure / No Milk', hex: '#3d2213', ratio: 0.0, price: 0 },
  { id: 'oat', label: 'Barista Oat', hex: '#e8d7be', ratio: 0.58, price: 0.75 },
  { id: 'normandy', label: 'Normandy Whole', hex: '#f6efe4', ratio: 0.65, price: 0.5 },
  {
    id: 'pistachio',
    label: 'Pistachio Crème',
    hex: '#b9ca97',
    ratio: 0.6,
    price: 1.25,
  },
] as const;

const SIZE_PRICES: Record<DrinkSize, number> = {
  S: 0,
  M: 0.75,
  L: 1.5,
};

export const AtelierSection: React.FC<AtelierSectionProps> = ({
  ambienceMode,
  onAddCustomDrink,
}) => {
  const [vessel, setVessel] = useState<DrinkVessel>('hot');
  const [size, setSize] = useState<DrinkSize>('M');
  const [baseId, setBaseId] = useState<(typeof BASES)[number]['id']>('espresso');
  const [milkId, setMilkId] = useState<(typeof MILKS)[number]['id']>('oat');
  const [microfoam, setMicrofoam] = useState(true);
  const [caramelDrizzle, setCaramelDrizzle] = useState(false);
  const [pistachio, setPistachio] = useState(false);
  const [goldLeaf, setGoldLeaf] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const activeBase = BASES.find((b) => b.id === baseId) ?? BASES[0];
  const activeMilk = MILKS.find((m) => m.id === milkId) ?? MILKS[1];

  const visualConfig: DrinkVisualConfig = useMemo(
    () => ({
      vessel,
      size,
      baseHex: activeBase.hex,
      milkHex: activeMilk.hex,
      milkRatio: activeMilk.ratio,
      microfoam,
      caramelDrizzle,
      pistachio,
      goldLeaf,
    }),
    [
      vessel,
      size,
      activeBase.hex,
      activeMilk.hex,
      activeMilk.ratio,
      microfoam,
      caramelDrizzle,
      pistachio,
      goldLeaf,
    ],
  );

  const computedPrice = useMemo(() => {
    let total = activeBase.price + activeMilk.price + SIZE_PRICES[size];
    if (caramelDrizzle) total += 0.75;
    if (pistachio) total += 1.0;
    if (goldLeaf) total += 2.5;
    return Number(total.toFixed(2));
  }, [
    activeBase.price,
    activeMilk.price,
    size,
    caramelDrizzle,
    pistachio,
    goldLeaf,
  ]);

  const handleAddDrink = (): void => {
    const modifiers: string[] = [
      vessel === 'hot' ? 'Hot Porcelain Mug' : 'Iced Ribbed Glass',
      `Size ${size}`,
      activeMilk.label,
    ];
    if (microfoam) modifiers.push('Microfoam Dome');
    if (caramelDrizzle) modifiers.push('Caramel Drizzle');
    if (pistachio) modifiers.push('Crushed Pistachio');
    if (goldLeaf) modifiers.push('24k Gold Leaf');

    onAddCustomDrink({
      id: `atelier_${Date.now().toString(36)}`,
      menuItemId: `atelier-${baseId}-${vessel}-${size}`,
      name: `Bespoke ${activeBase.label}`,
      unitPrice: computedPrice,
      quantity: 1,
      category: 'espresso',
      modifiers,
    });
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1400);
  };

  return (
    <section
      id="atelier"
      className="hairline-border scroll-mt-24 border-t py-16"
    >
      <div className="mb-10">
        <p className="tabular-mono text-xs tracking-[0.2em] text-terracotta uppercase">
          02 · 3D Drink Atelier
        </p>
        <h2 className="font-display mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">
          Compose Your Bespoke Pour
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-stone-muted dark:text-stone-light">
          Every adjustment updates the 3D porcelain mug or ribbed iced glass in
          real time—from damped vessel volume to PBR milk blending and 3D
          garnishes.
        </p>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-12">
        {/* 3D Viewport */}
        <div className="lg:col-span-7">
          <ErrorBoundary fallbackTitle="3D Atelier Paused">
            <DrinkCustomizer3D
              config={visualConfig}
              ambienceMode={ambienceMode}
            />
          </ErrorBoundary>
        </div>

        {/* Configurator Controls */}
        <div className="hairline-border space-y-6 rounded-3xl border bg-white p-6 sm:p-8 lg:col-span-5 dark:bg-surface-dark">
          {/* Vessel & Size */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <span className="text-xs font-semibold text-stone-muted uppercase dark:text-stone-light">
                Vessel
              </span>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {(['hot', 'iced'] as DrinkVessel[]).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setVessel(v)}
                    className={`rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                      vessel === v
                        ? 'bg-terracotta text-alabaster'
                        : 'hairline-border border text-espresso hover:border-gold dark:text-alabaster'
                    }`}
                  >
                    {v === 'hot' ? 'Hot Mug' : 'Iced Glass'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="text-xs font-semibold text-stone-muted uppercase dark:text-stone-light">
                Size
              </span>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {(['S', 'M', 'L'] as DrinkSize[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSize(s)}
                    className={`tabular-mono rounded-xl px-2 py-2 text-xs font-medium transition-colors ${
                      size === s
                        ? 'border border-gold bg-gold/20 text-espresso dark:text-alabaster'
                        : 'hairline-border border text-stone-muted hover:text-espresso dark:text-stone-light'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Base Infusion */}
          <div>
            <span className="text-xs font-semibold text-stone-muted uppercase dark:text-stone-light">
              Base Infusion
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {BASES.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBaseId(b.id)}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                    baseId === b.id
                      ? 'border border-gold bg-gold/15 text-espresso dark:text-alabaster'
                      : 'hairline-border border text-stone-muted hover:border-gold dark:text-stone-light'
                  }`}
                >
                  <span
                    className="h-3 w-3 shrink-0 rounded-full border border-black/15"
                    style={{ backgroundColor: b.hex }}
                  />
                  <span>{b.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Milk Choice */}
          <div>
            <span className="text-xs font-semibold text-stone-muted uppercase dark:text-stone-light">
              Milk &amp; Texture
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {MILKS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMilkId(m.id)}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                    milkId === m.id
                      ? 'border border-gold bg-gold/15 text-espresso dark:text-alabaster'
                      : 'hairline-border border text-stone-muted hover:border-gold dark:text-stone-light'
                  }`}
                >
                  <span>{m.label}</span>
                  {m.price > 0 && (
                    <span className="tabular-mono text-[11px] text-stone-muted">
                      +${m.price.toFixed(2)}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* 3D Garnishes */}
          <div>
            <span className="text-xs font-semibold text-stone-muted uppercase dark:text-stone-light">
              3D Atelier Finishes
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
              {[
                {
                  label: 'Microfoam Dome',
                  checked: microfoam,
                  toggle: () => setMicrofoam((v) => !v),
                  extra: 'Incl.',
                },
                {
                  label: 'Caramel Drizzle',
                  checked: caramelDrizzle,
                  toggle: () => setCaramelDrizzle((v) => !v),
                  extra: '+$0.75',
                },
                {
                  label: 'Crushed Pistachio',
                  checked: pistachio,
                  toggle: () => setPistachio((v) => !v),
                  extra: '+$1.00',
                },
                {
                  label: '24k Gold Leaf',
                  checked: goldLeaf,
                  toggle: () => setGoldLeaf((v) => !v),
                  extra: '+$2.50',
                },
              ].map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onClick={t.toggle}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-left transition-colors ${
                    t.checked
                      ? 'border border-terracotta/50 bg-terracotta/10 text-espresso dark:text-alabaster'
                      : 'hairline-border border text-stone-muted dark:text-stone-light'
                  }`}
                >
                  <span className="font-medium">{t.label}</span>
                  <span className="tabular-mono text-[10px]">{t.extra}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="hairline-border flex items-center justify-between border-t pt-5">
            <div>
              <span className="block text-[11px] text-stone-muted uppercase dark:text-stone-light">
                Atelier Total
              </span>
              <span className="tabular-mono text-2xl font-semibold text-espresso dark:text-alabaster">
                ${computedPrice.toFixed(2)}
              </span>
            </div>

            <button
              type="button"
              onClick={handleAddDrink}
              className="inline-flex items-center gap-2 rounded-full bg-terracotta px-6 py-3 text-sm font-medium text-alabaster transition-colors hover:bg-terracotta-hover"
            >
              {addedFeedback ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Added to Bag
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  Add Bespoke Drink
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
