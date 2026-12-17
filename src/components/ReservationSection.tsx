import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Users, XCircle } from 'lucide-react';
import {
  RESERVATION_TIME_SLOTS,
  ZONE_METADATA,
} from '../data/starterCatalog';
import {
  cancelReservationBatch,
  createReservationBatch,
  makeSlotKey,
  subscribeSlotOccupancyByDate,
} from '../lib/cafeService';
import { SeatingZone3D } from '../three/SeatingZone3D';
import type {
  AmbienceMode,
  ReservationRecord,
  ReservationZone,
  SalonUser,
  SlotOccupancyRecord,
} from '../types/cafe';
import { ErrorBoundary } from './ErrorBoundary';

interface ReservationSectionProps {
  ambienceMode: AmbienceMode;
  user: SalonUser | null;
  onRequestSignIn: () => Promise<SalonUser | null>;
  userReservations: ReservationRecord[];
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const ReservationSection: React.FC<ReservationSectionProps> = ({
  ambienceMode,
  user,
  onRequestSignIn,
  userReservations,
}) => {
  const [selectedZone, setSelectedZone] =
    useState<ReservationZone>('velvet_banquette');
  const [date, setDate] = useState<string>(getTodayIso);
  const [timeSlot, setTimeSlot] = useState<string>(RESERVATION_TIME_SLOTS[1]);
  const [partySize, setPartySize] = useState<number>(2);
  const [notes, setNotes] = useState<string>('');
  const [slotMap, setSlotMap] = useState<Record<string, SlotOccupancyRecord>>(
    {},
  );
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeSlotOccupancyByDate(date, setSlotMap);
    return () => unsub();
  }, [date]);

  const activeSlotKey = makeSlotKey(date, timeSlot, selectedZone);
  const activeBooked = slotMap[activeSlotKey]?.bookedTables ?? 0;
  const activeMax = ZONE_METADATA[selectedZone].maxTables;
  const activeFull = activeBooked >= activeMax;

  const handleBook = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);
    setSubmitting(true);
    try {
      let activeUser = user;
      if (!activeUser) {
        activeUser = await onRequestSignIn();
      }
      if (!activeUser) {
        setErrorMsg('Please sign in to confirm your salon table.');
        return;
      }

      const res = await createReservationBatch({
        userId: activeUser.uid,
        guestName: activeUser.displayName,
        guestEmail: activeUser.email,
        zone: selectedZone,
        date,
        timeSlot,
        partySize,
        notes,
      });

      setNotes('');
      setFeedback(
        `Confirmed: ${ZONE_METADATA[res.zone].name} for ${res.partySize} on ${res.date} at ${res.timeSlot}.`,
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to confirm reservation.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="reserve"
      className="hairline-border scroll-mt-24 border-t py-16"
    >
      <div className="mb-10">
        <p className="tabular-mono text-xs tracking-[0.2em] text-terracotta uppercase">
          04 · Spatial Salon Booking
        </p>
        <h2 className="font-display mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">
          Reserve Your Table in 3D
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-stone-muted dark:text-stone-light">
          Click any zone inside our Le Marais miniature diorama or choose a
          zone card below to inspect live table capacity before booking.
        </p>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-12">
        {/* 3D Seating Layout + Zone Cards */}
        <div className="space-y-4 lg:col-span-7">
          <ErrorBoundary fallbackTitle="3D Seating Map Paused">
            <SeatingZone3D
              selectedZone={selectedZone}
              onSelectZone={setSelectedZone}
              ambienceMode={ambienceMode}
            />
          </ErrorBoundary>

          <div className="grid gap-3 sm:grid-cols-3">
            {(Object.keys(ZONE_METADATA) as ReservationZone[]).map((zoneKey) => {
              const meta = ZONE_METADATA[zoneKey];
              const slotKey = makeSlotKey(date, timeSlot, zoneKey);
              const booked = slotMap[slotKey]?.bookedTables ?? 0;
              const isSelected = selectedZone === zoneKey;

              return (
                <button
                  key={zoneKey}
                  type="button"
                  onClick={() => setSelectedZone(zoneKey)}
                  className={`rounded-2xl p-4 text-left transition-colors ${
                    isSelected
                      ? 'border-2 border-gold bg-white shadow-sm dark:bg-surface-dark'
                      : 'hairline-border border bg-white/70 hover:border-gold dark:bg-surface-dark/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="tabular-mono text-[11px] font-semibold text-terracotta">
                      {booked}/{meta.maxTables} tables
                    </span>
                    <span className="tabular-mono text-[10px] text-stone-muted dark:text-stone-light">
                      {meta.seatsPerTable}
                    </span>
                  </div>
                  <h3 className="font-display mt-1.5 text-lg font-semibold">
                    {meta.name}
                  </h3>
                  <p className="mt-1 text-xs text-stone-muted dark:text-stone-light">
                    {meta.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Reservation Form & User Bookings */}
        <div className="space-y-6 lg:col-span-5">
          <form
            onSubmit={(e) => void handleBook(e)}
            className="hairline-border space-y-5 rounded-3xl border bg-white p-6 sm:p-8 dark:bg-surface-dark"
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="tabular-mono text-[11px] text-gold uppercase">
                  Selected Zone
                </span>
                <h3 className="font-display text-2xl font-semibold">
                  {ZONE_METADATA[selectedZone].name}
                </h3>
              </div>
              <span
                className={`tabular-mono rounded-full px-3 py-1 text-xs font-medium ${
                  activeFull
                    ? 'bg-terracotta/15 text-terracotta'
                    : 'bg-gold/15 text-espresso dark:text-alabaster'
                }`}
              >
                {activeBooked}/{activeMax} booked
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-stone-muted uppercase dark:text-stone-light">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  Date
                </label>
                <input
                  type="date"
                  value={date}
                  min={getTodayIso()}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="tabular-mono hairline-border mt-1.5 w-full rounded-xl border bg-alabaster px-3 py-2 text-xs dark:bg-slate-espresso"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-stone-muted uppercase dark:text-stone-light">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  Party Size
                </label>
                <select
                  value={partySize}
                  onChange={(e) => setPartySize(Number(e.target.value))}
                  className="tabular-mono hairline-border mt-1.5 w-full rounded-xl border bg-alabaster px-3 py-2 text-xs dark:bg-slate-espresso"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? 'Guest' : 'Guests'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-stone-muted uppercase dark:text-stone-light">
                Time Slot (Live Capacity)
              </span>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {RESERVATION_TIME_SLOTS.map((slot) => {
                  const key = makeSlotKey(date, slot, selectedZone);
                  const booked = slotMap[key]?.bookedTables ?? 0;
                  const full = booked >= activeMax;
                  const active = timeSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={full}
                      onClick={() => setTimeSlot(slot)}
                      className={`tabular-mono rounded-xl px-2 py-2 text-xs font-medium transition-colors ${
                        full
                          ? 'cursor-not-allowed bg-stone-muted/15 text-stone-muted line-through'
                          : active
                            ? 'bg-terracotta text-alabaster'
                            : 'hairline-border border text-espresso hover:border-gold dark:text-alabaster'
                      }`}
                    >
                      {slot} ({booked}/{activeMax})
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-muted uppercase dark:text-stone-light">
                Occasion / Notes
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Window light, birthday pastry, quiet corner..."
                className="hairline-border mt-1.5 w-full rounded-xl border bg-alabaster px-3 py-2 text-xs dark:bg-slate-espresso"
              />
            </div>

            {errorMsg && <p className="text-xs text-terracotta">{errorMsg}</p>}
            {feedback && (
              <p className="flex items-center gap-1.5 text-xs text-espresso dark:text-alabaster">
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-gold"
                  aria-hidden="true"
                />
                {feedback}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || activeFull}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-terracotta py-3 text-sm font-medium text-alabaster transition-colors hover:bg-terracotta-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting
                ? 'Confirming Table...'
                : activeFull
                  ? 'Slot Full (4/4)'
                  : user
                    ? 'Confirm Table Reservation'
                    : 'Sign In & Reserve Table'}
            </button>
          </form>

          {/* Customer's Active Reservations */}
          {userReservations.length > 0 && (
            <div className="hairline-border space-y-3 rounded-3xl border bg-white p-5 dark:bg-surface-dark">
              <p className="tabular-mono text-[11px] tracking-wider text-gold uppercase">
                Your Salon Bookings
              </p>
              {userReservations.slice(0, 4).map((res) => (
                <div
                  key={res.id}
                  className="hairline-border flex items-center justify-between gap-3 rounded-xl border bg-alabaster p-3 text-xs dark:bg-slate-espresso"
                >
                  <div>
                    <p className="font-semibold">
                      {ZONE_METADATA[res.zone].name}
                    </p>
                    <p className="tabular-mono text-[11px] text-stone-muted dark:text-stone-light">
                      {res.date} · {res.timeSlot} · {res.partySize} guests ·{' '}
                      <span className="capitalize">{res.status}</span>
                    </p>
                  </div>
                  {res.status === 'confirmed' && (
                    <button
                      type="button"
                      onClick={() => void cancelReservationBatch(res)}
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-terracotta hover:bg-terracotta/10"
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Cancel
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
