import React, { useEffect, useState } from 'react';
import {
  Check,
  CloudUpload,
  Lock,
  Minus,
  Plus,
  ShieldCheck,
  Tag,
  Trash2,
} from 'lucide-react';
import {
  checkIsAdmin,
  deleteMenuItem,
  subscribeAllOrders,
  subscribeAllReservations,
  subscribePromoCodesLocalOrAdmin,
  syncStarterCatalog,
  updateCafeConfig,
  updateOrderStatus,
  updateReservationStatus,
  upsertMenuItem,
  upsertPromoCode,
} from '../lib/cafeService';
import { isFirebaseConfigured } from '../lib/firebase';
import { ZONE_METADATA } from '../data/starterCatalog';
import type {
  CafeConfig,
  MenuCategory,
  MenuItem,
  OrderRecord,
  OrderStatus,
  PromoCodeRecord,
  ReservationRecord,
  ReservationStatus,
  SalonUser,
} from '../types/cafe';

interface OwnerDashboardProps {
  user: SalonUser | null;
  onRequestSignIn: () => Promise<SalonUser | null>;
  onSignOut: () => Promise<void>;
  menuItems: MenuItem[];
  cafeConfig: CafeConfig;
}

type OwnerTab = 'orders' | 'reservations' | 'menu' | 'salon';

const NEXT_ORDER_STATUS: Record<OrderStatus, OrderStatus | null> = {
  received: 'preparing',
  preparing: 'ready',
  ready: 'completed',
  completed: null,
};

export const OwnerDashboard: React.FC<OwnerDashboardProps> = ({
  user,
  onRequestSignIn,
  onSignOut,
  menuItems,
  cafeConfig,
}) => {
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingAdmin, setCheckingAdmin] = useState(false);
  const [activeTab, setActiveTab] = useState<OwnerTab>('orders');

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [reservations, setReservations] = useState<ReservationRecord[]>([]);
  const [promos, setPromos] = useState<PromoCodeRecord[]>([]);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  // New Menu Item Form
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<MenuCategory>('patisserie');
  const [newPrice, setNewPrice] = useState('6.50');
  const [newDesc, setNewDesc] = useState('');

  // New Promo Form
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [promoPercentInput, setPromoPercentInput] = useState('15');
  const [promoLabelInput, setPromoLabelInput] = useState('');

  // Salon Config Local Draft
  const [announcementDraft, setAnnouncementDraft] = useState(
    cafeConfig.announcement,
  );
  const [waitDraft, setWaitDraft] = useState(String(cafeConfig.waitMinutes));

  useEffect(() => {
    setAnnouncementDraft(cafeConfig.announcement);
    setWaitDraft(String(cafeConfig.waitMinutes));
  }, [cafeConfig.announcement, cafeConfig.waitMinutes]);

  useEffect(() => {
    let active = true;
    if (!user) {
      setIsAdmin(false);
      return;
    }
    setCheckingAdmin(true);
    void checkIsAdmin(user.uid).then((ok) => {
      if (active) {
        setIsAdmin(ok);
        setCheckingAdmin(false);
      }
    });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!user || !isAdmin) return;
    const u1 = subscribeAllOrders(setOrders);
    const u2 = subscribeAllReservations(setReservations);
    const u3 = subscribePromoCodesLocalOrAdmin(setPromos);
    return () => {
      u1();
      u2();
      u3();
    };
  }, [user, isAdmin]);

  const handleSyncCatalog = async (): Promise<void> => {
    await syncStarterCatalog();
    setSyncNotice('Starter catalog & promo codes synced.');
    window.setTimeout(() => setSyncNotice(null), 2500);
  };

  const handleAddMenuItem = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    const price = Number(newPrice);
    if (!newName.trim() || !Number.isFinite(price) || price <= 0) return;
    const slug = newName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    await upsertMenuItem({
      id: `${newCategory}-${slug || Date.now()}`,
      name: newName.trim(),
      category: newCategory,
      description: newDesc.trim() || 'Freshly prepared at Maison L’Arceau.',
      price: Number(price.toFixed(2)),
      inStock: true,
      supportsGrind: newCategory === 'roastery',
    });
    setNewName('');
    setNewDesc('');
  };

  const handleAddPromo = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    const pct = Math.min(60, Math.max(1, Math.round(Number(promoPercentInput))));
    if (!promoCodeInput.trim()) return;
    await upsertPromoCode({
      code: promoCodeInput.trim().toUpperCase(),
      discountPercent: pct,
      active: true,
      label: promoLabelInput.trim() || `${pct}% Off Salon Order`,
    });
    setPromoCodeInput('');
    setPromoLabelInput('');
  };

  const activeOrderCount = orders.filter((o) => o.status !== 'completed').length;
  const activeResCount = reservations.filter(
    (r) => r.status === 'confirmed' || r.status === 'seated',
  ).length;

  return (
    <section
      id="owner"
      className="hairline-border scroll-mt-24 border-t py-16"
    >
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="tabular-mono text-xs tracking-[0.2em] text-gold uppercase">
            05 · Salon Operations Console
          </p>
          <h2 className="font-display mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">
            Owner &amp; Barista Desk
          </h2>
        </div>

        {user && isAdmin && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleSyncCatalog()}
              className="hairline-border inline-flex items-center gap-1.5 rounded-full border bg-white px-4 py-2 text-xs font-medium hover:border-gold dark:bg-surface-dark"
            >
              <CloudUpload className="h-3.5 w-3.5 text-terracotta" aria-hidden="true" />
              Sync Starter Catalog to Cloud
            </button>
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="hairline-border rounded-full border px-4 py-2 text-xs font-medium text-stone-muted hover:text-espresso dark:text-stone-light"
            >
              Sign Out ({user.displayName})
            </button>
          </div>
        )}
      </div>

      {syncNotice && (
        <p className="mb-4 text-xs font-medium text-terracotta">{syncNotice}</p>
      )}

      {/* Auth Gate */}
      {!user ? (
        <div className="hairline-border rounded-3xl border bg-white p-8 text-center dark:bg-surface-dark">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-gold/40 bg-alabaster text-gold dark:bg-slate-espresso">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="font-display text-2xl font-semibold">
            Owner Authentication Required
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-stone-muted dark:text-stone-light">
            {isFirebaseConfigured
              ? 'Sign in with your authorized Google account listed in /admins/{uid} to manage orders, reservations, menu stock, and salon ambience.'
              : 'Firebase env vars are not configured—sign in to the Local Salon Demo Owner desk to test live order queues, reservations, and stock controls.'}
          </p>
          <button
            type="button"
            onClick={() => void onRequestSignIn()}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-terracotta px-6 py-3 text-sm font-medium text-alabaster transition-colors hover:bg-terracotta-hover"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            {isFirebaseConfigured
              ? 'Sign In with Google'
              : 'Enter Demo Owner Desk'}
          </button>
        </div>
      ) : checkingAdmin ? (
        <div className="hairline-border rounded-3xl border bg-white p-8 text-center text-sm text-stone-muted dark:bg-surface-dark dark:text-stone-light">
          Verifying admin credentials…
        </div>
      ) : !isAdmin ? (
        <div className="hairline-border rounded-3xl border bg-white p-8 text-center dark:bg-surface-dark">
          <h3 className="font-display text-2xl font-semibold">
            Access Restricted
          </h3>
          <p className="mt-2 text-sm text-stone-muted dark:text-stone-light">
            Signed in as <span className="tabular-mono">{user.email}</span> (UID:{' '}
            <span className="tabular-mono">{user.uid}</span>). Add this UID to{' '}
            <code className="tabular-mono text-xs">/admins/{user.uid}</code> in
            Firestore to unlock Owner operations.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPI Strip + Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'orders', label: `Orders Queue (${activeOrderCount})` },
                  {
                    id: 'reservations',
                    label: `Reservations (${activeResCount})`,
                  },
                  { id: 'menu', label: `Menu & Stock (${menuItems.length})` },
                  { id: 'salon', label: 'Promos & Ambience' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`rounded-full px-4 py-2 text-xs font-medium transition-colors ${
                    activeTab === t.id
                      ? 'bg-terracotta text-alabaster'
                      : 'hairline-border border bg-white text-stone-muted hover:border-gold dark:bg-surface-dark dark:text-stone-light'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Tab 1: Orders Queue */}
          {activeTab === 'orders' && (
            <div className="grid gap-4 md:grid-cols-2">
              {orders.length === 0 ? (
                <div className="hairline-border rounded-2xl border bg-white p-6 text-sm text-stone-muted md:col-span-2 dark:bg-surface-dark dark:text-stone-light">
                  No orders yet. Place an order from the Menu or 3D Atelier to
                  see live tickets appear here.
                </div>
              ) : (
                orders.map((order) => {
                  const next = NEXT_ORDER_STATUS[order.status];
                  return (
                    <div
                      key={order.id}
                      className="hairline-border flex flex-col justify-between rounded-2xl border bg-white p-5 dark:bg-surface-dark"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="tabular-mono text-xs font-semibold text-gold uppercase">
                            #{order.id.slice(-6)} · {order.status}
                          </span>
                          <span className="tabular-mono text-sm font-semibold">
                            ${order.total.toFixed(2)}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-semibold">
                          {order.customerName} · {order.fulfillment} (
                          {order.readyWindow})
                        </p>
                        <ul className="mt-2 space-y-1 text-xs text-stone-muted dark:text-stone-light">
                          {order.items.map((it, idx) => (
                            <li key={`${it.menuItemId}_${idx}`}>
                              <span className="tabular-mono font-semibold">
                                {it.quantity}×
                              </span>{' '}
                              {it.name}
                              {it.grind ? ` (${it.grind})` : ''}
                              {it.modifiers?.length
                                ? ` — ${it.modifiers.join(', ')}`
                                : ''}
                            </li>
                          ))}
                        </ul>
                        {order.baristaNotes && (
                          <p className="mt-2 text-xs italic text-terracotta">
                            Note: {order.baristaNotes}
                          </p>
                        )}
                      </div>

                      {next && (
                        <button
                          type="button"
                          onClick={() => void updateOrderStatus(order.id, next)}
                          className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-full bg-espresso px-4 py-2 text-xs font-medium text-alabaster transition-colors hover:bg-terracotta dark:bg-gold dark:text-espresso"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Advance to &ldquo;{next}&rdquo;
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Tab 2: Reservations */}
          {activeTab === 'reservations' && (
            <div className="space-y-3">
              {reservations.length === 0 ? (
                <div className="hairline-border rounded-2xl border bg-white p-6 text-sm text-stone-muted dark:bg-surface-dark dark:text-stone-light">
                  No table reservations yet.
                </div>
              ) : (
                reservations.map((res) => (
                  <div
                    key={res.id}
                    className="hairline-border flex flex-col justify-between gap-4 rounded-2xl border bg-white p-5 sm:flex-row sm:items-center dark:bg-surface-dark"
                  >
                    <div>
                      <span className="tabular-mono text-[11px] font-semibold text-gold uppercase">
                        {res.date} · {res.timeSlot} · {res.status}
                      </span>
                      <h3 className="font-display text-xl font-semibold">
                        {res.guestName} ({res.partySize} guests) —{' '}
                        {ZONE_METADATA[res.zone].name}
                      </h3>
                      {res.notes && (
                        <p className="text-xs text-stone-muted dark:text-stone-light">
                          {res.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          'confirmed',
                          'seated',
                          'completed',
                          'cancelled',
                        ] as ReservationStatus[]
                      ).map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={res.status === st}
                          onClick={() => void updateReservationStatus(res, st)}
                          className={`rounded-full px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                            res.status === st
                              ? 'bg-terracotta text-alabaster'
                              : 'hairline-border border text-stone-muted hover:border-gold dark:text-stone-light'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Tab 3: Menu & Stock CRUD */}
          {activeTab === 'menu' && (
            <div className="space-y-6">
              <form
                onSubmit={(e) => void handleAddMenuItem(e)}
                className="hairline-border grid gap-3 rounded-2xl border bg-white p-5 sm:grid-cols-12 dark:bg-surface-dark"
              >
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="New item name..."
                  className="hairline-border rounded-xl border bg-alabaster px-3 py-2 text-xs sm:col-span-3 dark:bg-slate-espresso"
                />
                <select
                  value={newCategory}
                  onChange={(e) =>
                    setNewCategory(e.target.value as MenuCategory)
                  }
                  className="hairline-border rounded-xl border bg-alabaster px-3 py-2 text-xs sm:col-span-2 dark:bg-slate-espresso"
                >
                  <option value="espresso">Espresso</option>
                  <option value="patisserie">Patisserie</option>
                  <option value="roastery">Roastery</option>
                  <option value="merch">Merch</option>
                </select>
                <input
                  type="number"
                  step="0.25"
                  min="0.5"
                  max="500"
                  required
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="tabular-mono hairline-border rounded-xl border bg-alabaster px-3 py-2 text-xs sm:col-span-2 dark:bg-slate-espresso"
                />
                <input
                  type="text"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Short tasting description..."
                  className="hairline-border rounded-xl border bg-alabaster px-3 py-2 text-xs sm:col-span-3 dark:bg-slate-espresso"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-terracotta px-4 py-2 text-xs font-medium text-alabaster hover:bg-terracotta-hover sm:col-span-2"
                >
                  Add Item
                </button>
              </form>

              <div className="space-y-2">
                {menuItems.map((item) => (
                  <div
                    key={item.id}
                    className="hairline-border flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white px-5 py-3.5 dark:bg-surface-dark"
                  >
                    <div>
                      <span className="tabular-mono text-[10px] text-gold uppercase">
                        {item.category}
                      </span>
                      <p className="font-display text-lg font-semibold">
                        {item.name}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <div className="hairline-border inline-flex items-center rounded-full border">
                        <button
                          type="button"
                          onClick={() =>
                            void upsertMenuItem({
                              ...item,
                              price: Math.max(
                                0.5,
                                Number((item.price - 0.25).toFixed(2)),
                              ),
                            })
                          }
                          aria-label={`Decrease price for ${item.name}`}
                          className="p-1.5 text-stone-muted hover:text-espresso"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <span className="tabular-mono px-2 text-xs font-semibold">
                          ${item.price.toFixed(2)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void upsertMenuItem({
                              ...item,
                              price: Number((item.price + 0.25).toFixed(2)),
                            })
                          }
                          aria-label={`Increase price for ${item.name}`}
                          className="p-1.5 text-stone-muted hover:text-espresso"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          void upsertMenuItem({
                            ...item,
                            inStock: !item.inStock,
                          })
                        }
                        className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                          item.inStock
                            ? 'bg-gold/20 text-espresso dark:text-alabaster'
                            : 'bg-terracotta/15 text-terracotta'
                        }`}
                      >
                        {item.inStock ? 'In Stock' : 'Sold Out'}
                      </button>

                      <button
                        type="button"
                        onClick={() => void deleteMenuItem(item.id)}
                        aria-label={`Delete ${item.name}`}
                        className="p-1.5 text-stone-muted hover:text-terracotta"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tab 4: Promos & Salon Ambience */}
          {activeTab === 'salon' && (
            <div className="grid gap-6 md:grid-cols-2">
              <div className="hairline-border space-y-4 rounded-2xl border bg-white p-6 dark:bg-surface-dark">
                <h3 className="font-display text-2xl font-semibold">
                  Salon Ambience &amp; Status
                </h3>

                <div className="flex gap-2">
                  {(['morning_sun', 'evening_candle'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() =>
                        void updateCafeConfig({
                          ...cafeConfig,
                          ambienceMode: mode,
                        })
                      }
                      className={`flex-1 rounded-xl py-2.5 text-xs font-medium transition-colors ${
                        cafeConfig.ambienceMode === mode
                          ? 'bg-terracotta text-alabaster'
                          : 'hairline-border border text-stone-muted dark:text-stone-light'
                      }`}
                    >
                      {mode === 'morning_sun'
                        ? 'Morning Sun (Light)'
                        : 'Evening Candle (Dark)'}
                    </button>
                  ))}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-muted uppercase dark:text-stone-light">
                    Salon Announcement
                  </label>
                  <input
                    type="text"
                    value={announcementDraft}
                    onChange={(e) => setAnnouncementDraft(e.target.value)}
                    className="hairline-border mt-1.5 w-full rounded-xl border bg-alabaster px-3 py-2 text-xs dark:bg-slate-espresso"
                  />
                </div>

                <div className="flex items-center gap-4">
                  <div className="flex-1">
                    <label className="block text-xs font-semibold text-stone-muted uppercase dark:text-stone-light">
                      Est. Wait (min)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="120"
                      value={waitDraft}
                      onChange={(e) => setWaitDraft(e.target.value)}
                      className="tabular-mono hairline-border mt-1.5 w-full rounded-xl border bg-alabaster px-3 py-2 text-xs dark:bg-slate-espresso"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void updateCafeConfig({
                        ...cafeConfig,
                        announcement: announcementDraft,
                        waitMinutes: Math.max(
                          0,
                          Math.min(120, Math.round(Number(waitDraft) || 0)),
                        ),
                      })
                    }
                    className="mt-5 rounded-full bg-espresso px-5 py-2.5 text-xs font-medium text-alabaster hover:bg-terracotta dark:bg-gold dark:text-espresso"
                  >
                    Save Salon Config
                  </button>
                </div>
              </div>

              <div className="hairline-border space-y-4 rounded-2xl border bg-white p-6 dark:bg-surface-dark">
                <h3 className="font-display flex items-center gap-2 text-2xl font-semibold">
                  <Tag className="h-5 w-5 text-gold" aria-hidden="true" />
                  Promo Code Manager
                </h3>

                <form
                  onSubmit={(e) => void handleAddPromo(e)}
                  className="grid grid-cols-12 gap-2"
                >
                  <input
                    type="text"
                    required
                    value={promoCodeInput}
                    onChange={(e) => setPromoCodeInput(e.target.value)}
                    placeholder="CODE"
                    className="tabular-mono hairline-border col-span-4 rounded-xl border bg-alabaster px-3 py-2 text-xs uppercase dark:bg-slate-espresso"
                  />
                  <input
                    type="number"
                    min="1"
                    max="60"
                    required
                    value={promoPercentInput}
                    onChange={(e) => setPromoPercentInput(e.target.value)}
                    className="tabular-mono hairline-border col-span-2 rounded-xl border bg-alabaster px-2 py-2 text-xs dark:bg-slate-espresso"
                  />
                  <input
                    type="text"
                    value={promoLabelInput}
                    onChange={(e) => setPromoLabelInput(e.target.value)}
                    placeholder="Label"
                    className="hairline-border col-span-4 rounded-xl border bg-alabaster px-3 py-2 text-xs dark:bg-slate-espresso"
                  />
                  <button
                    type="submit"
                    className="col-span-2 rounded-xl bg-terracotta py-2 text-xs font-medium text-alabaster"
                  >
                    Save
                  </button>
                </form>

                <div className="space-y-2">
                  {promos.map((p) => (
                    <div
                      key={p.code}
                      className="hairline-border flex items-center justify-between rounded-xl border bg-alabaster px-3.5 py-2.5 text-xs dark:bg-slate-espresso"
                    >
                      <div>
                        <span className="tabular-mono font-semibold text-terracotta">
                          {p.code}
                        </span>{' '}
                        <span className="tabular-mono">
                          (-{p.discountPercent}%)
                        </span>
                        <p className="text-[11px] text-stone-muted dark:text-stone-light">
                          {p.label}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void upsertPromoCode({ ...p, active: !p.active })
                        }
                        className={`rounded-full px-3 py-1 text-[11px] font-medium ${
                          p.active
                            ? 'bg-gold/20 text-espresso dark:text-alabaster'
                            : 'bg-stone-muted/20 text-stone-muted'
                        }`}
                      >
                        {p.active ? 'Active' : 'Paused'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
