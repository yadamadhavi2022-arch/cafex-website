import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  DEFAULT_CAFE_CONFIG,
  STARTER_MENU_ITEMS,
  STARTER_PROMO_CODES,
  ZONE_METADATA,
} from '../data/starterCatalog';
import type {
  CafeConfig,
  CartItem,
  FulfillmentMethod,
  LoyaltyProfile,
  LoyaltyTier,
  MenuItem,
  OrderRecord,
  OrderStatus,
  PromoCodeRecord,
  ReservationRecord,
  ReservationStatus,
  ReservationZone,
  SlotOccupancyRecord,
} from '../types/cafe';
import { db, handleFirestoreError, isFirebaseConfigured } from './firebase';

// --- Local Demo Persistence Store (active when Firebase env is not configured) ---
const LOCAL_KEYS = {
  menu: 'larceau_demo_menu_v1',
  config: 'larceau_demo_config_v1',
  orders: 'larceau_demo_orders_v1',
  reservations: 'larceau_demo_reservations_v1',
  slots: 'larceau_demo_slots_v1',
  loyalty: 'larceau_demo_loyalty_v1',
  promos: 'larceau_demo_promos_v1',
} as const;

const LOCAL_EVENT = 'larceau-store-update';

function emitLocalUpdate(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(LOCAL_EVENT));
  }
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    emitLocalUpdate();
  } catch (err) {
    console.warn('[LocalStore] Could not persist:', err);
  }
}

function ensureLocalSeeded(): void {
  if (typeof window === 'undefined') return;
  if (!localStorage.getItem(LOCAL_KEYS.menu)) {
    writeLocal(LOCAL_KEYS.menu, STARTER_MENU_ITEMS);
  }
  if (!localStorage.getItem(LOCAL_KEYS.config)) {
    writeLocal(LOCAL_KEYS.config, DEFAULT_CAFE_CONFIG);
  }
  if (!localStorage.getItem(LOCAL_KEYS.promos)) {
    writeLocal(LOCAL_KEYS.promos, STARTER_PROMO_CODES);
  }
}

function subscribeLocal(callback: () => void): Unsubscribe {
  ensureLocalSeeded();
  callback();
  const handler = (): void => callback();
  window.addEventListener(LOCAL_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(LOCAL_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

export function computeLoyaltyTier(lifetimePoints: number): LoyaltyTier {
  if (lifetimePoints >= 1500) return 'Grand Cru';
  if (lifetimePoints >= 500) return 'Doré';
  return 'Atelier';
}

export function makeSlotKey(
  date: string,
  timeSlot: string,
  zone: ReservationZone,
): string {
  const cleanSlot = timeSlot.replace(':', '');
  return `${date}_${cleanSlot}_${zone}`;
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

// --- Subscriptions ---

export function subscribeMenuItems(
  onData: (items: MenuItem[]) => void,
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    return subscribeLocal(() => {
      onData(readLocal<MenuItem[]>(LOCAL_KEYS.menu, STARTER_MENU_ITEMS));
    });
  }

  return onSnapshot(
    collection(db, 'menuItems'),
    (snap) => {
      if (snap.empty) {
        onData(STARTER_MENU_ITEMS);
        return;
      }
      const list: MenuItem[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<MenuItem, 'id'>),
      }));
      onData(list);
    },
    (err) => {
      console.warn(handleFirestoreError(err, 'list', 'menuItems').message);
      onData(STARTER_MENU_ITEMS);
    },
  );
}

export function subscribeCafeConfig(
  onData: (config: CafeConfig) => void,
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    return subscribeLocal(() => {
      onData(readLocal<CafeConfig>(LOCAL_KEYS.config, DEFAULT_CAFE_CONFIG));
    });
  }

  return onSnapshot(
    doc(db, 'cafeConfig', 'main'),
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_CAFE_CONFIG);
        return;
      }
      onData(snap.data() as CafeConfig);
    },
    (err) => {
      console.warn(
        handleFirestoreError(err, 'get', 'cafeConfig/main').message,
      );
      onData(DEFAULT_CAFE_CONFIG);
    },
  );
}

export function subscribeUserOrders(
  userId: string,
  onData: (orders: OrderRecord[]) => void,
): Unsubscribe {
  if (!userId) {
    onData([]);
    return () => {};
  }

  if (!isFirebaseConfigured || !db) {
    return subscribeLocal(() => {
      const all = readLocal<OrderRecord[]>(LOCAL_KEYS.orders, []);
      onData(
        all
          .filter((o) => o.userId === userId)
          .sort((a, b) => b.createdAtMs - a.createdAtMs),
      );
    });
  }

  const q = query(
    collection(db, 'orders'),
    where('userId', '==', userId),
    orderBy('createdAt', 'desc'),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: OrderRecord[] = snap.docs.map((d) => {
        const data = d.data();
        const createdMs = data.createdAt?.toMillis?.() ?? Date.now();
        return {
          id: d.id,
          userId: String(data.userId),
          customerName: String(data.customerName),
          customerEmail: String(data.customerEmail ?? ''),
          items: (data.items ?? []) as OrderRecord['items'],
          fulfillment: data.fulfillment as FulfillmentMethod,
          readyWindow: String(data.readyWindow),
          baristaNotes: String(data.baristaNotes ?? ''),
          promoCode: (data.promoCode ?? null) as string | null,
          loyaltyRedeemedPoints: Number(data.loyaltyRedeemedPoints ?? 0),
          subtotal: Number(data.subtotal),
          discount: Number(data.discount),
          total: Number(data.total),
          status: data.status as OrderStatus,
          createdAtMs: createdMs,
        };
      });
      onData(list);
    },
    (err) => {
      console.warn(handleFirestoreError(err, 'list', 'orders').message);
    },
  );
}

export function subscribeAllOrders(
  onData: (orders: OrderRecord[]) => void,
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    return subscribeLocal(() => {
      const all = readLocal<OrderRecord[]>(LOCAL_KEYS.orders, []);
      onData([...all].sort((a, b) => b.createdAtMs - a.createdAtMs));
    });
  }

  const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const list: OrderRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          customerName: String(data.customerName),
          customerEmail: String(data.customerEmail ?? ''),
          items: (data.items ?? []) as OrderRecord['items'],
          fulfillment: data.fulfillment as FulfillmentMethod,
          readyWindow: String(data.readyWindow),
          baristaNotes: String(data.baristaNotes ?? ''),
          promoCode: (data.promoCode ?? null) as string | null,
          loyaltyRedeemedPoints: Number(data.loyaltyRedeemedPoints ?? 0),
          subtotal: Number(data.subtotal),
          discount: Number(data.discount),
          total: Number(data.total),
          status: data.status as OrderStatus,
          createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
        };
      });
      onData(list);
    },
    (err) => {
      console.warn(handleFirestoreError(err, 'list', 'orders').message);
    },
  );
}

export function subscribeLoyaltyProfile(
  userId: string,
  onData: (profile: LoyaltyProfile) => void,
): Unsubscribe {
  const defaultProfile: LoyaltyProfile = {
    points: 120, // Welcome gift so guests can immediately try loyalty redemption
    lifetimePoints: 120,
    tier: 'Atelier',
  };

  if (!userId) {
    onData({ points: 0, lifetimePoints: 0, tier: 'Atelier' });
    return () => {};
  }

  if (!isFirebaseConfigured || !db) {
    return subscribeLocal(() => {
      const map = readLocal<Record<string, LoyaltyProfile>>(
        LOCAL_KEYS.loyalty,
        {},
      );
      onData(map[userId] ?? defaultProfile);
    });
  }

  return onSnapshot(
    doc(db, 'loyaltyProfiles', userId),
    (snap) => {
      if (!snap.exists()) {
        onData(defaultProfile);
        return;
      }
      const d = snap.data();
      onData({
        points: Number(d.points ?? 0),
        lifetimePoints: Number(d.lifetimePoints ?? 0),
        tier: (d.tier as LoyaltyTier) ?? 'Atelier',
      });
    },
    (err) => {
      console.warn(
        handleFirestoreError(err, 'get', `loyaltyProfiles/${userId}`).message,
      );
      onData(defaultProfile);
    },
  );
}

export function subscribeSlotOccupancyByDate(
  date: string,
  onData: (slots: Record<string, SlotOccupancyRecord>) => void,
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    return subscribeLocal(() => {
      const all = readLocal<Record<string, SlotOccupancyRecord>>(
        LOCAL_KEYS.slots,
        {},
      );
      const filtered: Record<string, SlotOccupancyRecord> = {};
      for (const [k, v] of Object.entries(all)) {
        if (v.date === date) filtered[k] = v;
      }
      onData(filtered);
    });
  }

  const q = query(
    collection(db, 'slotOccupancy'),
    where('date', '==', date),
  );
  return onSnapshot(
    q,
    (snap) => {
      const map: Record<string, SlotOccupancyRecord> = {};
      snap.docs.forEach((d) => {
        map[d.id] = {
          slotKey: d.id,
          ...(d.data() as Omit<SlotOccupancyRecord, 'slotKey'>),
        };
      });
      onData(map);
    },
    (err) => {
      console.warn(
        handleFirestoreError(err, 'list', 'slotOccupancy').message,
      );
    },
  );
}

export function subscribeUserReservations(
  userId: string,
  onData: (items: ReservationRecord[]) => void,
): Unsubscribe {
  if (!userId) {
    onData([]);
    return () => {};
  }

  if (!isFirebaseConfigured || !db) {
    return subscribeLocal(() => {
      const all = readLocal<ReservationRecord[]>(LOCAL_KEYS.reservations, []);
      onData(
        all
          .filter((r) => r.userId === userId)
          .sort((a, b) => b.createdAtMs - a.createdAtMs),
      );
    });
  }

  const q = query(
    collection(db, 'reservations'),
    where('userId', '==', userId),
    orderBy('createdAt', 'desc'),
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: String(data.userId),
            guestName: String(data.guestName),
            guestEmail: String(data.guestEmail ?? ''),
            zone: data.zone as ReservationZone,
            date: String(data.date),
            timeSlot: String(data.timeSlot),
            partySize: Number(data.partySize),
            notes: String(data.notes ?? ''),
            status: data.status as ReservationStatus,
            createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
          };
        }),
      );
    },
    (err) => {
      console.warn(
        handleFirestoreError(err, 'list', 'reservations').message,
      );
    },
  );
}

export function subscribeAllReservations(
  onData: (items: ReservationRecord[]) => void,
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    return subscribeLocal(() => {
      const all = readLocal<ReservationRecord[]>(LOCAL_KEYS.reservations, []);
      onData([...all].sort((a, b) => b.createdAtMs - a.createdAtMs));
    });
  }

  const q = query(collection(db, 'reservations'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: String(data.userId),
            guestName: String(data.guestName),
            guestEmail: String(data.guestEmail ?? ''),
            zone: data.zone as ReservationZone,
            date: String(data.date),
            timeSlot: String(data.timeSlot),
            partySize: Number(data.partySize),
            notes: String(data.notes ?? ''),
            status: data.status as ReservationStatus,
            createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
          };
        }),
      );
    },
    (err) => {
      console.warn(
        handleFirestoreError(err, 'list', 'reservations').message,
      );
    },
  );
}

// --- Commercial & Operations Mutations ---

export async function validatePromoCode(
  rawCode: string,
): Promise<PromoCodeRecord | null> {
  const code = rawCode.trim().toUpperCase();
  if (!code) return null;

  if (!isFirebaseConfigured || !db) {
    ensureLocalSeeded();
    const promos = readLocal<PromoCodeRecord[]>(
      LOCAL_KEYS.promos,
      STARTER_PROMO_CODES,
    );
    const match = promos.find((p) => p.code === code && p.active);
    return match ?? null;
  }

  try {
    const snap = await getDoc(doc(db, 'promoCodes', code));
    if (!snap.exists()) return null;
    const data = snap.data() as PromoCodeRecord;
    return data.active ? data : null;
  } catch (err) {
    throw handleFirestoreError(err, 'get', `promoCodes/${code}`);
  }
}

export async function placeOrderBatch(params: {
  userId: string;
  customerName: string;
  customerEmail: string;
  items: CartItem[];
  fulfillment: FulfillmentMethod;
  readyWindow: string;
  baristaNotes: string;
  promoCode: string | null;
  promoDiscountPercent: number;
  redeemLoyalty: boolean;
  currentLoyalty: LoyaltyProfile;
}): Promise<OrderRecord> {
  const subtotal = Number(
    params.items
      .reduce((acc, item) => acc + item.unitPrice * item.quantity, 0)
      .toFixed(2),
  );
  const promoDiscount = Number(
    ((subtotal * params.promoDiscountPercent) / 100).toFixed(2),
  );
  const canRedeem = params.redeemLoyalty && params.currentLoyalty.points >= 100;
  const loyaltyDiscount = canRedeem ? 5 : 0;
  const loyaltyRedeemedPoints = canRedeem ? 100 : 0;
  const discount = Math.min(
    subtotal,
    Number((promoDiscount + loyaltyDiscount).toFixed(2)),
  );
  const total = Math.max(0, Number((subtotal - discount).toFixed(2)));
  const earnedPoints = Math.max(5, Math.round(total * 10));

  const nextPoints = Math.max(
    0,
    params.currentLoyalty.points - loyaltyRedeemedPoints + earnedPoints,
  );
  const nextLifetime = params.currentLoyalty.lifetimePoints + earnedPoints;
  const nextTier = computeLoyaltyTier(nextLifetime);

  const orderId = generateId('ord');
  const cleanItems = params.items.map((item) => ({
    menuItemId: item.menuItemId,
    name: item.name,
    unitPrice: item.unitPrice,
    quantity: item.quantity,
    ...(item.modifiers && item.modifiers.length > 0
      ? { modifiers: item.modifiers }
      : {}),
    ...(item.grind ? { grind: item.grind } : {}),
  }));

  const record: OrderRecord = {
    id: orderId,
    userId: params.userId,
    customerName: params.customerName,
    customerEmail: params.customerEmail,
    items: cleanItems,
    fulfillment: params.fulfillment,
    readyWindow: params.readyWindow,
    baristaNotes: params.baristaNotes.trim(),
    promoCode: params.promoCode,
    loyaltyRedeemedPoints,
    subtotal,
    discount,
    total,
    status: 'received',
    createdAtMs: Date.now(),
  };

  if (!isFirebaseConfigured || !db) {
    const existingOrders = readLocal<OrderRecord[]>(LOCAL_KEYS.orders, []);
    writeLocal(LOCAL_KEYS.orders, [record, ...existingOrders]);

    const loyaltyMap = readLocal<Record<string, LoyaltyProfile>>(
      LOCAL_KEYS.loyalty,
      {},
    );
    loyaltyMap[params.userId] = {
      points: nextPoints,
      lifetimePoints: nextLifetime,
      tier: nextTier,
    };
    writeLocal(LOCAL_KEYS.loyalty, loyaltyMap);
    return record;
  }

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', orderId), {
      userId: params.userId,
      customerName: params.customerName,
      customerEmail: params.customerEmail,
      items: cleanItems,
      fulfillment: params.fulfillment,
      readyWindow: params.readyWindow,
      baristaNotes: params.baristaNotes.trim(),
      promoCode: params.promoCode,
      loyaltyRedeemedPoints,
      subtotal,
      discount,
      total,
      status: 'received',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'loyaltyProfiles', params.userId), {
      points: nextPoints,
      lifetimePoints: nextLifetime,
      tier: nextTier,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return record;
  } catch (err) {
    throw handleFirestoreError(err, 'write', `orders/${orderId}`);
  }
}

export async function createReservationBatch(params: {
  userId: string;
  guestName: string;
  guestEmail: string;
  zone: ReservationZone;
  date: string;
  timeSlot: string;
  partySize: number;
  notes: string;
}): Promise<ReservationRecord> {
  const resId = generateId('res');
  const slotKey = makeSlotKey(params.date, params.timeSlot, params.zone);
  const maxTables = ZONE_METADATA[params.zone].maxTables;

  const record: ReservationRecord = {
    id: resId,
    userId: params.userId,
    guestName: params.guestName,
    guestEmail: params.guestEmail,
    zone: params.zone,
    date: params.date,
    timeSlot: params.timeSlot,
    partySize: params.partySize,
    notes: params.notes.trim(),
    status: 'confirmed',
    createdAtMs: Date.now(),
  };

  if (!isFirebaseConfigured || !db) {
    const slots = readLocal<Record<string, SlotOccupancyRecord>>(
      LOCAL_KEYS.slots,
      {},
    );
    const current = slots[slotKey];
    const booked = current ? current.bookedTables : 0;
    if (booked >= maxTables) {
      throw new Error('This Salon zone is fully booked for that time slot.');
    }
    slots[slotKey] = {
      slotKey,
      date: params.date,
      timeSlot: params.timeSlot,
      zone: params.zone,
      bookedTables: booked + 1,
      maxTables,
      lastReservationId: resId,
    };
    writeLocal(LOCAL_KEYS.slots, slots);

    const existing = readLocal<ReservationRecord[]>(LOCAL_KEYS.reservations, []);
    writeLocal(LOCAL_KEYS.reservations, [record, ...existing]);
    return record;
  }

  try {
    const slotRef = doc(db, 'slotOccupancy', slotKey);
    const slotSnap = await getDoc(slotRef);
    const currentBooked = slotSnap.exists()
      ? Number(slotSnap.data().bookedTables ?? 0)
      : 0;
    if (currentBooked >= maxTables) {
      throw new Error('This Salon zone is fully booked for that time slot.');
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'reservations', resId), {
      userId: params.userId,
      guestName: params.guestName,
      guestEmail: params.guestEmail,
      zone: params.zone,
      date: params.date,
      timeSlot: params.timeSlot,
      partySize: params.partySize,
      notes: params.notes.trim(),
      status: 'confirmed',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(slotRef, {
      date: params.date,
      timeSlot: params.timeSlot,
      zone: params.zone,
      bookedTables: currentBooked + 1,
      maxTables,
      lastReservationId: resId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return record;
  } catch (err) {
    throw handleFirestoreError(err, 'write', `reservations/${resId}`);
  }
}

export async function cancelReservationBatch(
  reservation: ReservationRecord,
): Promise<void> {
  const slotKey = makeSlotKey(
    reservation.date,
    reservation.timeSlot,
    reservation.zone,
  );
  const maxTables = ZONE_METADATA[reservation.zone].maxTables;

  if (!isFirebaseConfigured || !db) {
    const all = readLocal<ReservationRecord[]>(LOCAL_KEYS.reservations, []);
    writeLocal(
      LOCAL_KEYS.reservations,
      all.map((r) =>
        r.id === reservation.id ? { ...r, status: 'cancelled' } : r,
      ),
    );
    const slots = readLocal<Record<string, SlotOccupancyRecord>>(
      LOCAL_KEYS.slots,
      {},
    );
    if (slots[slotKey]) {
      slots[slotKey] = {
        ...slots[slotKey],
        bookedTables: Math.max(0, slots[slotKey].bookedTables - 1),
        lastReservationId: reservation.id,
      };
      writeLocal(LOCAL_KEYS.slots, slots);
    }
    return;
  }

  try {
    const slotRef = doc(db, 'slotOccupancy', slotKey);
    const slotSnap = await getDoc(slotRef);
    const currentBooked = slotSnap.exists()
      ? Number(slotSnap.data().bookedTables ?? 0)
      : 0;

    const batch = writeBatch(db);
    batch.update(doc(db, 'reservations', reservation.id), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
    if (slotSnap.exists() && currentBooked > 0) {
      batch.set(slotRef, {
        date: reservation.date,
        timeSlot: reservation.timeSlot,
        zone: reservation.zone,
        bookedTables: Math.max(0, currentBooked - 1),
        maxTables,
        lastReservationId: reservation.id,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    throw handleFirestoreError(err, 'update', `reservations/${reservation.id}`);
  }
}

// --- Owner Operations Console Functions ---

export async function checkIsAdmin(uid: string): Promise<boolean> {
  if (!uid) return false;
  if (!isFirebaseConfigured || !db) {
    return true; // Local Demo Owner mode allows testing the Owner Console
  }
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    const all = readLocal<OrderRecord[]>(LOCAL_KEYS.orders, []);
    writeLocal(
      LOCAL_KEYS.orders,
      all.map((o) => (o.id === orderId ? { ...o, status } : o)),
    );
    return;
  }
  try {
    await setDoc(
      doc(db, 'orders', orderId),
      { status, updatedAt: serverTimestamp() },
      { merge: true },
    );
  } catch (err) {
    throw handleFirestoreError(err, 'update', `orders/${orderId}`);
  }
}

export async function updateReservationStatus(
  reservation: ReservationRecord,
  status: ReservationStatus,
): Promise<void> {
  if (status === 'cancelled' && reservation.status === 'confirmed') {
    await cancelReservationBatch(reservation);
    return;
  }

  if (!isFirebaseConfigured || !db) {
    const all = readLocal<ReservationRecord[]>(LOCAL_KEYS.reservations, []);
    writeLocal(
      LOCAL_KEYS.reservations,
      all.map((r) => (r.id === reservation.id ? { ...r, status } : r)),
    );
    return;
  }
  try {
    await setDoc(
      doc(db, 'reservations', reservation.id),
      { status, updatedAt: serverTimestamp() },
      { merge: true },
    );
  } catch (err) {
    throw handleFirestoreError(
      err,
      'update',
      `reservations/${reservation.id}`,
    );
  }
}

export async function upsertMenuItem(item: MenuItem): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    const all = readLocal<MenuItem[]>(LOCAL_KEYS.menu, STARTER_MENU_ITEMS);
    const exists = all.some((m) => m.id === item.id);
    const next = exists
      ? all.map((m) => (m.id === item.id ? item : m))
      : [item, ...all];
    writeLocal(LOCAL_KEYS.menu, next);
    return;
  }

  try {
    await setDoc(doc(db, 'menuItems', item.id), {
      name: item.name,
      category: item.category,
      description: item.description,
      price: Number(item.price),
      inStock: item.inStock,
      ...(item.visualPreset ? { visualPreset: item.visualPreset } : {}),
      ...(item.tastingNotes ? { tastingNotes: item.tastingNotes } : {}),
      ...(typeof item.supportsGrind === 'boolean'
        ? { supportsGrind: item.supportsGrind }
        : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    throw handleFirestoreError(err, 'write', `menuItems/${item.id}`);
  }
}

export async function deleteMenuItem(itemId: string): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    const all = readLocal<MenuItem[]>(LOCAL_KEYS.menu, STARTER_MENU_ITEMS);
    writeLocal(
      LOCAL_KEYS.menu,
      all.filter((m) => m.id !== itemId),
    );
    return;
  }
  try {
    await deleteDoc(doc(db, 'menuItems', itemId));
  } catch (err) {
    throw handleFirestoreError(err, 'delete', `menuItems/${itemId}`);
  }
}

export async function syncStarterCatalog(): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    writeLocal(LOCAL_KEYS.menu, STARTER_MENU_ITEMS);
    writeLocal(LOCAL_KEYS.promos, STARTER_PROMO_CODES);
    writeLocal(LOCAL_KEYS.config, DEFAULT_CAFE_CONFIG);
    return;
  }

  try {
    const batch = writeBatch(db);
    for (const item of STARTER_MENU_ITEMS) {
      batch.set(doc(db, 'menuItems', item.id), {
        name: item.name,
        category: item.category,
        description: item.description,
        price: item.price,
        inStock: item.inStock,
        ...(item.visualPreset ? { visualPreset: item.visualPreset } : {}),
        ...(item.tastingNotes ? { tastingNotes: item.tastingNotes } : {}),
        ...(typeof item.supportsGrind === 'boolean'
          ? { supportsGrind: item.supportsGrind }
          : {}),
        updatedAt: serverTimestamp(),
      });
    }
    for (const promo of STARTER_PROMO_CODES) {
      batch.set(doc(db, 'promoCodes', promo.code), {
        ...promo,
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'cafeConfig', 'main'), {
      ...DEFAULT_CAFE_CONFIG,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    throw handleFirestoreError(err, 'write', 'starterCatalogBatch');
  }
}

export function subscribePromoCodesLocalOrAdmin(
  onData: (promos: PromoCodeRecord[]) => void,
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    return subscribeLocal(() => {
      onData(readLocal<PromoCodeRecord[]>(LOCAL_KEYS.promos, STARTER_PROMO_CODES));
    });
  }
  // Note: promoCodes listing is locked in rules for non-admins; we seed known
  // starter codes for display and fetch exact keys on demand.
  onData(STARTER_PROMO_CODES);
  return () => {};
}

export async function upsertPromoCode(promo: PromoCodeRecord): Promise<void> {
  const normalized: PromoCodeRecord = {
    ...promo,
    code: promo.code.trim().toUpperCase(),
  };
  if (!isFirebaseConfigured || !db) {
    const all = readLocal<PromoCodeRecord[]>(
      LOCAL_KEYS.promos,
      STARTER_PROMO_CODES,
    );
    const exists = all.some((p) => p.code === normalized.code);
    writeLocal(
      LOCAL_KEYS.promos,
      exists
        ? all.map((p) => (p.code === normalized.code ? normalized : p))
        : [normalized, ...all],
    );
    return;
  }
  try {
    await setDoc(doc(db, 'promoCodes', normalized.code), {
      ...normalized,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    throw handleFirestoreError(err, 'write', `promoCodes/${normalized.code}`);
  }
}

export async function updateCafeConfig(config: CafeConfig): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    writeLocal(LOCAL_KEYS.config, config);
    return;
  }
  try {
    await setDoc(doc(db, 'cafeConfig', 'main'), {
      ...config,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    throw handleFirestoreError(err, 'write', 'cafeConfig/main');
  }
}
