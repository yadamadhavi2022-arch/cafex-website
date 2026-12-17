import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { placeOrderBatch, validatePromoCode } from '../lib/cafeService';
import type {
  CartItem,
  FulfillmentMethod,
  LoyaltyProfile,
  OrderRecord,
  OrderStatus,
  PromoCodeRecord,
  SalonUser,
} from '../types/cafe';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (id: string, delta: number) => void;
  onRemoveItem: (id: string) => void;
  onClearBag: () => void;
  user: SalonUser | null;
  onRequestSignIn: () => Promise<SalonUser | null>;
  loyalty: LoyaltyProfile;
  recentOrders: OrderRecord[];
}

const ORDER_STEPS: OrderStatus[] = [
  'received',
  'preparing',
  'ready',
  'completed',
];

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  items,
  onUpdateQty,
  onRemoveItem,
  onClearBag,
  user,
  onRequestSignIn,
  loyalty,
  recentOrders,
}) => {
  const [fulfillment, setFulfillment] = useState<FulfillmentMethod>('Pickup');
  const [readyWindow, setReadyWindow] = useState('ASAP (8–12 min)');
  const [baristaNotes, setBaristaNotes] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<PromoCodeRecord | null>(
    null,
  );
  const [promoFeedback, setPromoFeedback] = useState<string | null>(null);
  const [redeemLoyalty, setRedeemLoyalty] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  if (!isOpen) return null;

  const subtotal = Number(
    items
      .reduce((acc, item) => acc + item.unitPrice * item.quantity, 0)
      .toFixed(2),
  );
  const promoDiscount = appliedPromo
    ? Number(((subtotal * appliedPromo.discountPercent) / 100).toFixed(2))
    : 0;
  const canRedeemLoyalty = loyalty.points >= 100;
  const loyaltyDiscount = redeemLoyalty && canRedeemLoyalty ? 5 : 0;
  const totalDiscount = Math.min(subtotal, promoDiscount + loyaltyDiscount);
  const total = Math.max(0, Number((subtotal - totalDiscount).toFixed(2)));

  const handleApplyPromo = async (): Promise<void> => {
    setPromoFeedback(null);
    if (!promoInput.trim()) return;
    try {
      const promo = await validatePromoCode(promoInput);
      if (!promo) {
        setAppliedPromo(null);
        setPromoFeedback('Code not recognized or inactive.');
        return;
      }
      setAppliedPromo(promo);
      setPromoFeedback(`${promo.code} applied: ${promo.label}`);
    } catch (err) {
      setPromoFeedback(
        err instanceof Error ? err.message : 'Unable to validate code.',
      );
    }
  };

  const handleCheckout = async (): Promise<void> => {
    if (items.length === 0) return;
    setCheckoutError(null);
    setSubmitting(true);
    try {
      let activeUser = user;
      if (!activeUser) {
        activeUser = await onRequestSignIn();
      }
      if (!activeUser) {
        setCheckoutError('Please sign in to place your salon order.');
        return;
      }

      await placeOrderBatch({
        userId: activeUser.uid,
        customerName: activeUser.displayName,
        customerEmail: activeUser.email,
        items,
        fulfillment,
        readyWindow,
        baristaNotes,
        promoCode: appliedPromo?.code ?? null,
        promoDiscountPercent: appliedPromo?.discountPercent ?? 0,
        redeemLoyalty: redeemLoyalty && canRedeemLoyalty,
        currentLoyalty: loyalty,
      });

      onClearBag();
      setBaristaNotes('');
      setRedeemLoyalty(false);
    } catch (err) {
      setCheckoutError(
        err instanceof Error ? err.message : 'Checkout could not complete.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Maison L'Arceau Shopping Bag"
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
    >
      <div className="hairline-border flex h-full w-full max-w-md flex-col border-l bg-alabaster text-espresso shadow-2xl dark:bg-slate-espresso dark:text-alabaster">
        {/* Drawer Header */}
        <div className="hairline-border flex items-center justify-between border-b px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-terracotta" aria-hidden="true" />
            <h2 className="font-display text-2xl font-semibold">Your Bag</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="hairline-border rounded-full border p-2 text-stone-muted hover:text-espresso dark:text-stone-light dark:hover:text-alabaster"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {items.length === 0 ? (
            <div className="hairline-border rounded-2xl border bg-white p-6 text-center dark:bg-surface-dark">
              <p className="font-display text-xl font-semibold">
                Your salon bag is empty
              </p>
              <p className="mt-1 text-xs text-stone-muted dark:text-stone-light">
                Explore the Menu, 3D Drink Atelier, or Roastery Showcase to add
                crafted pours and patisserie.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="hairline-border rounded-2xl border bg-white p-4 dark:bg-surface-dark"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-lg font-semibold">
                        {item.name}
                      </h3>
                      {item.grind && (
                        <p className="tabular-mono text-[11px] text-gold">
                          Grind: {item.grind}
                        </p>
                      )}
                      {item.modifiers && item.modifiers.length > 0 && (
                        <p className="mt-1 text-[11px] text-stone-muted dark:text-stone-light">
                          {item.modifiers.join(' · ')}
                        </p>
                      )}
                    </div>
                    <span className="tabular-mono text-sm font-semibold">
                      ${(item.unitPrice * item.quantity).toFixed(2)}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <div className="hairline-border inline-flex items-center rounded-full border">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, -1)}
                        aria-label={`Decrease ${item.name} quantity`}
                        className="p-1.5 text-stone-muted hover:text-espresso dark:text-stone-light"
                      >
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <span className="tabular-mono px-2.5 text-xs font-medium">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, 1)}
                        aria-label={`Increase ${item.name} quantity`}
                        className="p-1.5 text-stone-muted hover:text-espresso dark:text-stone-light"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      aria-label={`Remove ${item.name}`}
                      className="text-xs text-stone-muted hover:text-terracotta dark:text-stone-light"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Fulfillment & Notes */}
          {items.length > 0 && (
            <div className="hairline-border space-y-4 rounded-2xl border bg-white p-4 dark:bg-surface-dark">
              <div>
                <span className="block text-[11px] font-semibold text-stone-muted uppercase dark:text-stone-light">
                  Fulfillment
                </span>
                <div className="mt-2 grid grid-cols-3 gap-1.5">
                  {(['Pickup', 'Dine-In', 'Delivery'] as FulfillmentMethod[]).map(
                    (method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setFulfillment(method)}
                        className={`rounded-xl py-2 text-xs font-medium transition-colors ${
                          fulfillment === method
                            ? 'bg-terracotta text-alabaster'
                            : 'hairline-border border text-stone-muted dark:text-stone-light'
                        }`}
                      >
                        {method}
                      </button>
                    ),
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-muted uppercase dark:text-stone-light">
                  Ready Window
                </label>
                <select
                  value={readyWindow}
                  onChange={(e) => setReadyWindow(e.target.value)}
                  className="hairline-border mt-1.5 w-full rounded-xl border bg-alabaster px-3 py-2 text-xs dark:bg-slate-espresso"
                >
                  <option>ASAP (8–12 min)</option>
                  <option>In 30 minutes</option>
                  <option>In 1 hour</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-muted uppercase dark:text-stone-light">
                  Barista Notes
                </label>
                <input
                  type="text"
                  value={baristaNotes}
                  onChange={(e) => setBaristaNotes(e.target.value)}
                  placeholder="Extra hot, light ice, warm pastry..."
                  className="hairline-border mt-1.5 w-full rounded-xl border bg-alabaster px-3 py-2 text-xs dark:bg-slate-espresso"
                />
              </div>

              {/* Promo Code */}
              <div>
                <label className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-muted uppercase dark:text-stone-light">
                  <Tag className="h-3 w-3 text-gold" aria-hidden="true" />
                  Promo Code (try PATISSERIE15)
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="PATISSERIE15"
                    className="tabular-mono hairline-border flex-1 rounded-xl border bg-alabaster px-3 py-2 text-xs uppercase dark:bg-slate-espresso"
                  />
                  <button
                    type="button"
                    onClick={() => void handleApplyPromo()}
                    className="hairline-border rounded-xl border px-3.5 py-2 text-xs font-medium hover:border-gold"
                  >
                    Apply
                  </button>
                </div>
                {promoFeedback && (
                  <p className="mt-1.5 text-[11px] text-terracotta">
                    {promoFeedback}
                  </p>
                )}
              </div>

              {/* Loyalty Points */}
              <div className="hairline-border flex items-center justify-between rounded-xl border bg-alabaster p-3 dark:bg-slate-espresso">
                <div className="flex items-center gap-2">
                  <Award className="h-4 w-4 text-gold" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-semibold">
                      {loyalty.tier} ·{' '}
                      <span className="tabular-mono">{loyalty.points} pts</span>
                    </p>
                    <p className="text-[11px] text-stone-muted dark:text-stone-light">
                      Redeem 100 pts for -$5.00
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!canRedeemLoyalty}
                  onClick={() => setRedeemLoyalty((r) => !r)}
                  className={`rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                    !canRedeemLoyalty
                      ? 'cursor-not-allowed bg-stone-muted/20 text-stone-muted'
                      : redeemLoyalty
                        ? 'bg-gold text-espresso'
                        : 'hairline-border border text-espresso dark:text-alabaster'
                  }`}
                >
                  {redeemLoyalty ? 'Applied (-$5)' : 'Redeem'}
                </button>
              </div>
            </div>
          )}

          {/* Live Customer Order Status Tracker */}
          {recentOrders.length > 0 && (
            <div className="space-y-3">
              <p className="tabular-mono text-[11px] tracking-wider text-gold uppercase">
                Live Salon Order Tracker
              </p>
              {recentOrders.slice(0, 3).map((order) => {
                const activeStep = ORDER_STEPS.indexOf(order.status);
                return (
                  <div
                    key={order.id}
                    className="hairline-border rounded-2xl border bg-white p-4 dark:bg-surface-dark"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="tabular-mono font-semibold">
                        #{order.id.slice(-6).toUpperCase()}
                      </span>
                      <span className="tabular-mono text-stone-muted dark:text-stone-light">
                        ${order.total.toFixed(2)} · {order.fulfillment}
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-4 gap-1">
                      {ORDER_STEPS.map((step, idx) => (
                        <div key={step} className="space-y-1 text-center">
                          <div
                            className={`h-1.5 rounded-full ${
                              idx <= activeStep
                                ? 'bg-terracotta'
                                : 'bg-stone-muted/20'
                            }`}
                          />
                          <span className="tabular-mono block text-[10px] capitalize text-stone-muted dark:text-stone-light">
                            {step}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Totals & Checkout */}
        {items.length > 0 && (
          <div className="hairline-border space-y-3 border-t bg-white px-6 py-4 dark:bg-surface-dark">
            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-stone-muted dark:text-stone-light">
                <span>Subtotal</span>
                <span className="tabular-mono">${subtotal.toFixed(2)}</span>
              </div>
              {totalDiscount > 0 && (
                <div className="flex justify-between text-terracotta">
                  <span>Promo &amp; Loyalty</span>
                  <span className="tabular-mono">
                    -${totalDiscount.toFixed(2)}
                  </span>
                </div>
              )}
              <div className="flex justify-between pt-1 text-base font-semibold">
                <span>Total</span>
                <span className="tabular-mono">${total.toFixed(2)}</span>
              </div>
            </div>

            {checkoutError && (
              <p className="text-xs text-terracotta">{checkoutError}</p>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleCheckout()}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-terracotta py-3 text-sm font-medium text-alabaster transition-colors hover:bg-terracotta-hover disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {submitting
                ? 'Sending to Barista...'
                : user
                  ? 'Place Order'
                  : 'Sign In & Place Order'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
