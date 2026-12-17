import React, { useState } from 'react';
import { Menu, Moon, ShoppingBag, Sun, X } from 'lucide-react';
import type { AmbienceMode, NavSectionId } from '../types/cafe';

interface HeaderProps {
  ambienceMode: AmbienceMode;
  onToggleAmbience: () => void;
  bagCount: number;
  onOpenBag: () => void;
}

const NAV_LINKS: ReadonlyArray<{ id: NavSectionId; label: string }> = [
  { id: 'menu', label: 'Menu' },
  { id: 'atelier', label: '3D Atelier' },
  { id: 'roastery', label: 'Roastery' },
  { id: 'reserve', label: 'Reserve' },
  { id: 'owner', label: 'Owner' },
];

export const Header: React.FC<HeaderProps> = ({
  ambienceMode,
  onToggleAmbience,
  bagCount,
  onOpenBag,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isEvening = ambienceMode === 'evening_candle';

  return (
    <header className="hairline-border sticky top-0 z-40 border-b bg-alabaster/90 backdrop-blur-md transition-colors duration-300 dark:bg-slate-espresso/90">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="#top"
          className="group flex shrink-0 items-center gap-2.5 focus:outline-none"
        >
          <span
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-t-full border border-gold/60 text-gold transition-colors group-hover:border-terracotta group-hover:text-terracotta"
          >
            <span className="h-3.5 w-3.5 rounded-t-full border border-current" />
          </span>
          <span className="font-display text-xl font-semibold tracking-tight whitespace-nowrap text-espresso sm:text-2xl dark:text-alabaster">
            Maison L&apos;Arceau
          </span>
        </a>

        {/* Zone 2: 5 Single-Line Navigation Links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden items-center gap-7 md:flex"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.id}
              href={`#${link.id}`}
              className="text-sm font-medium whitespace-nowrap text-stone-muted transition-colors hover:text-espresso dark:text-stone-light dark:hover:text-alabaster"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Ambience Toggle + Bag (N) CTA */}
        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleAmbience}
            aria-label={
              isEvening
                ? 'Switch to Morning Sun light ambience'
                : 'Switch to Evening Candle dark ambience'
            }
            title={isEvening ? 'Evening Candle' : 'Morning Sun'}
            className="hairline-border inline-flex h-9 items-center gap-1.5 rounded-full border bg-white px-3 text-xs font-medium text-espresso transition-colors hover:border-gold dark:bg-surface-dark dark:text-alabaster"
          >
            {isEvening ? (
              <>
                <Moon className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                <span className="hidden sm:inline">Evening Candle</span>
              </>
            ) : (
              <>
                <Sun className="h-3.5 w-3.5 text-terracotta" aria-hidden="true" />
                <span className="hidden sm:inline">Morning Sun</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenBag}
            className="inline-flex h-9 items-center gap-2 rounded-full bg-terracotta px-4 text-sm font-medium whitespace-nowrap text-alabaster transition-colors hover:bg-terracotta-hover"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span>
              Bag (<span className="tabular-mono">{bagCount}</span>)
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label="Toggle navigation menu"
            className="hairline-border inline-flex h-9 w-9 items-center justify-center rounded-full border bg-white text-espresso md:hidden dark:bg-surface-dark dark:text-alabaster"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile Navigation"
          className="hairline-border border-t bg-alabaster px-4 py-3 md:hidden dark:bg-slate-espresso"
        >
          <div className="flex flex-col gap-2">
            {NAV_LINKS.map((link) => (
              <a
                key={link.id}
                href={`#${link.id}`}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-espresso transition-colors hover:bg-white dark:text-alabaster dark:hover:bg-surface-dark"
              >
                {link.label}
              </a>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
};
