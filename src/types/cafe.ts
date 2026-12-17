export type AmbienceMode = 'morning_sun' | 'evening_candle';

export type NavSectionId = 'menu' | 'atelier' | 'roastery' | 'reserve' | 'owner';

export type MenuCategory = 'espresso' | 'patisserie' | 'roastery' | 'merch';

export type GrindOption = 'Whole Bean' | 'Espresso' | 'Pour Over';

export type FulfillmentMethod = 'Pickup' | 'Dine-In' | 'Delivery';

export type OrderStatus = 'received' | 'preparing' | 'ready' | 'completed';

export type ReservationZone =
  | 'marble_window'
  | 'velvet_banquette'
  | 'terracotta_patio';

export type ReservationStatus =
  | 'confirmed'
  | 'seated'
  | 'completed'
  | 'cancelled';

export type LoyaltyTier = 'Atelier' | 'Doré' | 'Grand Cru';

export interface MenuItem {
  id: string;
  name: string;
  category: MenuCategory;
  description: string;
  price: number;
  inStock: boolean;
  visualPreset?: string;
  tastingNotes?: string[];
  supportsGrind?: boolean;
  updatedAt?: string;
}

export interface CartItem {
  id: string;
  menuItemId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  category: MenuCategory;
  modifiers?: string[];
  grind?: GrindOption;
}

export interface CafeConfig {
  ambienceMode: AmbienceMode;
  isOpen: boolean;
  announcement: string;
  waitMinutes: number;
}

export interface OrderRecord {
  id: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  items: Array<{
    menuItemId: string;
    name: string;
    unitPrice: number;
    quantity: number;
    modifiers?: string[];
    grind?: GrindOption;
  }>;
  fulfillment: FulfillmentMethod;
  readyWindow: string;
  baristaNotes: string;
  promoCode: string | null;
  loyaltyRedeemedPoints: number;
  subtotal: number;
  discount: number;
  total: number;
  status: OrderStatus;
  createdAtMs: number;
}

export interface ReservationRecord {
  id: string;
  userId: string;
  guestName: string;
  guestEmail: string;
  zone: ReservationZone;
  date: string;
  timeSlot: string;
  partySize: number;
  notes: string;
  status: ReservationStatus;
  createdAtMs: number;
}

export interface SlotOccupancyRecord {
  slotKey: string;
  date: string;
  timeSlot: string;
  zone: ReservationZone;
  bookedTables: number;
  maxTables: number;
  lastReservationId: string;
}

export interface LoyaltyProfile {
  points: number;
  lifetimePoints: number;
  tier: LoyaltyTier;
}

export interface PromoCodeRecord {
  code: string;
  discountPercent: number;
  active: boolean;
  label: string;
}

export interface SalonUser {
  uid: string;
  displayName: string;
  email: string;
  isDemo: boolean;
}
