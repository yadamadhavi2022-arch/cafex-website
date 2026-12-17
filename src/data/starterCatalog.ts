import type {
  CafeConfig,
  MenuItem,
  PromoCodeRecord,
  ReservationZone,
} from '../types/cafe';

export const DEFAULT_CAFE_CONFIG: CafeConfig = {
  ambienceMode: 'morning_sun',
  isOpen: true,
  announcement:
    'Autumn Harvest: Ethiopian Guji & Cardamom Kouign-Amann baked fresh every hour.',
  waitMinutes: 8,
};

export const STARTER_MENU_ITEMS: MenuItem[] = [
  {
    id: 'espresso-marais-cortado',
    name: 'Le Marais Cortado',
    category: 'espresso',
    description:
      'Double ristretto of our Paris No. 3 roast folded with velvety microsteamed Normandy milk.',
    price: 5.5,
    inStock: true,
    visualPreset: 'cortado',
    tastingNotes: ['Roasted Hazelnut', 'Cacao Nib', 'Caramel'],
  },
  {
    id: 'espresso-pistachio-latte',
    name: 'Pistachio Crème Latte',
    category: 'espresso',
    description:
      'Bronte pistachio praline crema, double espresso, and crushed roasted pistachios.',
    price: 7.25,
    inStock: true,
    visualPreset: 'pistachio',
    tastingNotes: ['Bronte Pistachio', 'Sweet Cream', 'Vanilla'],
  },
  {
    id: 'espresso-vanilla-cold-brew',
    name: 'Iced Bourbon Vanilla Tonic',
    category: 'espresso',
    description:
      '18-hour cold extraction over hand-cut crystal ice with Madagascar vanilla bean.',
    price: 6.75,
    inStock: true,
    visualPreset: 'iced_tonic',
    tastingNotes: ['Bergamot', 'Madagascar Vanilla', 'Sparkling Citrus'],
  },
  {
    id: 'patisserie-croissant-beurre',
    name: 'Croissant au Beurre d’Isigny',
    category: 'patisserie',
    description:
      '27-layer laminated French pastry with cultured Normandy AOP butter and honeycomb crumb.',
    price: 5.25,
    inStock: true,
    visualPreset: 'croissant',
    tastingNotes: ['Cultured Butter', 'Toasted Brioche', 'Flaky Crust'],
  },
  {
    id: 'patisserie-tarte-noisette',
    name: 'Tartelette Praliné Noisette',
    category: 'patisserie',
    description:
      'Crisp cocoa sablé shell filled with Piedmont hazelnut gianduja and 24k gold leaf.',
    price: 8.5,
    inStock: true,
    visualPreset: 'tart',
    tastingNotes: ['Gianduja', 'Dark Ganache', 'Fleur de Sel'],
  },
  {
    id: 'patisserie-kouign-amann',
    name: 'Cardamom Kouign-Amann',
    category: 'patisserie',
    description:
      'Caramelized salted butter pastry layered with freshly ground green cardamom.',
    price: 6.0,
    inStock: true,
    visualPreset: 'pastry',
    tastingNotes: ['Burnt Sugar', 'Green Cardamom', 'Salted Butter'],
  },
  {
    id: 'roastery-guji-lot-04',
    name: 'Ethiopia Guji — Lot 04',
    category: 'roastery',
    description:
      'Washed high-altitude heirloom harvest roasted light-medium for floral clarity.',
    price: 22.0,
    inStock: true,
    supportsGrind: true,
    visualPreset: 'guji',
    tastingNotes: ['Jasmine Blossom', 'White Peach', 'Honey'],
  },
  {
    id: 'roastery-paris-no-3',
    name: "L'Arceau House Blend No. 3",
    category: 'roastery',
    description:
      'Our flagship espresso roast balancing Colombian Huila sweetness and Brazilian body.',
    price: 19.5,
    inStock: true,
    supportsGrind: true,
    visualPreset: 'house',
    tastingNotes: ['Dark Chocolate', 'Toasted Almond', 'Fig'],
  },
  {
    id: 'merch-porcelain-mug',
    name: 'Atelier Porcelain Mug (280ml)',
    category: 'merch',
    description:
      'Wheel-thrown Limoges-inspired alabaster ceramic mug featured in our 3D Salon.',
    price: 28.0,
    inStock: true,
    visualPreset: 'mug',
    tastingNotes: ['Kiln Glazed', 'Heat-Retaining Rim'],
  },
];

export const STARTER_PROMO_CODES: PromoCodeRecord[] = [
  {
    code: 'PATISSERIE15',
    discountPercent: 15,
    active: true,
    label: '15% Off Morning Salon Order',
  },
  {
    code: 'LATTELOVE',
    discountPercent: 10,
    active: true,
    label: '10% Off Specialty Drinks',
  },
];

export const ZONE_METADATA: Record<
  ReservationZone,
  {
    name: string;
    subtitle: string;
    maxTables: number;
    seatsPerTable: string;
  }
> = {
  marble_window: {
    name: 'Marble Window Bar',
    subtitle: 'Sunlit street-facing Carrara counter for espresso & pastry.',
    maxTables: 4,
    seatsPerTable: '1–2 guests',
  },
  velvet_banquette: {
    name: 'Terracotta Banquette Salon',
    subtitle: 'Plush curved banquettes beneath the sculpted Le Marais arches.',
    maxTables: 4,
    seatsPerTable: '2–6 guests',
  },
  terracotta_patio: {
    name: 'Olive Courtyard Patio',
    subtitle: 'Quiet cobbled courtyard flanked by potted Mediterranean olives.',
    maxTables: 4,
    seatsPerTable: '2–4 guests',
  },
};

export const RESERVATION_TIME_SLOTS: readonly string[] = [
  '09:00',
  '10:30',
  '12:30',
  '15:00',
  '17:30',
  '19:30',
];
