import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { ArrowRight } from 'lucide-react';
import { AtelierSection } from './components/AtelierSection';
import { CartDrawer } from './components/CartDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { MenuSection } from './components/MenuSection';
import { OwnerDashboard } from './components/OwnerDashboard';
import { ReservationSection } from './components/ReservationSection';
import { RoasteryShowcaseSection } from './components/RoasteryShowcaseSection';
import { DEFAULT_CAFE_CONFIG, STARTER_MENU_ITEMS } from './data/starterCatalog';
import {
  subscribeCafeConfig,
  subscribeLoyaltyProfile,
  subscribeMenuItems,
  subscribeUserOrders,
  subscribeUserReservations,
} from './lib/cafeService';
import {
  auth,
  isFirebaseConfigured,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './lib/firebase';
import { HeroCafeScene } from './three/HeroCafeScene';
import type {
  AmbienceMode,
  CafeConfig,
  CartItem,
  GrindOption,
  LoyaltyProfile,
  MenuItem,
  OrderRecord,
  ReservationRecord,
  SalonUser,
} from './types/cafe';

export function App(): React.ReactElement {
  const [cafeConfig, setCafeConfig] = useState<CafeConfig>(DEFAULT_CAFE_CONFIG);
  const [localAmbienceOverride, setLocalAmbienceOverride] =
    useState<AmbienceMode | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>(STARTER_MENU_ITEMS);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [bagOpen, setBagOpen] = useState(false);

  const [user, setUser] = useState<SalonUser | null>(null);
  const [loyalty, setLoyalty] = useState<LoyaltyProfile>({
    points: 0,
    lifetimePoints: 0,
    tier: 'Atelier',
  });
  const [userOrders, setUserOrders] = useState<OrderRecord[]>([]);
  const [userReservations, setUserReservations] = useState<ReservationRecord[]>(
    [],
  );

  const ambienceMode: AmbienceMode =
    localAmbienceOverride ?? cafeConfig.ambienceMode;

  // Sync Tailwind dark class with Morning Sun / Evening Candle
  useEffect(() => {
    document.documentElement.classList.toggle(
      'dark',
      ambienceMode === 'evening_candle',
    );
  }, [ambienceMode]);

  // Startup connection check & public catalog / config subscriptions
  useEffect(() => {
    void testConnection();
    const unsubMenu = subscribeMenuItems(setMenuItems);
    const unsubConfig = subscribeCafeConfig((cfg) => {
      setCafeConfig(cfg);
      setLocalAmbienceOverride(null);
    });
    return () => {
      unsubMenu();
      unsubConfig();
    };
  }, []);

  // Auth listener (Firebase Auth or local demo persistence)
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      const saved = localStorage.getItem('larceau_demo_user');
      if (saved) {
        try {
          setUser(JSON.parse(saved) as SalonUser);
        } catch {
          // ignore malformed storage
        }
      }
      return;
    }

    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        setUser({
          uid: fbUser.uid,
          displayName: fbUser.displayName || 'Salon Guest',
          email: fbUser.email || '',
          isDemo: false,
        });
      } else {
        setUser(null);
      }
    });
    return () => unsub();
  }, []);

  // User-scoped live subscriptions
  useEffect(() => {
    if (!user) {
      setLoyalty({ points: 0, lifetimePoints: 0, tier: 'Atelier' });
      setUserOrders([]);
      setUserReservations([]);
      return;
    }
    const u1 = subscribeLoyaltyProfile(user.uid, setLoyalty);
    const u2 = subscribeUserOrders(user.uid, setUserOrders);
    const u3 = subscribeUserReservations(user.uid, setUserReservations);
    return () => {
      u1();
      u2();
      u3();
    };
  }, [user]);

  const handleRequestSignIn = async (): Promise<SalonUser | null> => {
    if (!isFirebaseConfigured) {
      const demoUser: SalonUser = {
        uid: 'demo_salon_guest',
        displayName: 'Camille Laurent',
        email: 'camille@maisonlarceau.fr',
        isDemo: true,
      };
      localStorage.setItem('larceau_demo_user', JSON.stringify(demoUser));
      setUser(demoUser);
      return demoUser;
    }
    const fbUser = await signInWithGoogle();
    const mapped: SalonUser = {
      uid: fbUser.uid,
      displayName: fbUser.displayName || 'Salon Guest',
      email: fbUser.email || '',
      isDemo: false,
    };
    setUser(mapped);
    return mapped;
  };

  const handleSignOut = async (): Promise<void> => {
    if (!isFirebaseConfigured) {
      localStorage.removeItem('larceau_demo_user');
      setUser(null);
      return;
    }
    await signOutUser();
    setUser(null);
  };

  const handleToggleAmbience = (): void => {
    setLocalAmbienceOverride(
      ambienceMode === 'morning_sun' ? 'evening_candle' : 'morning_sun',
    );
  };

  const handleAddMenuToBag = (item: MenuItem, grind?: GrindOption): void => {
    const key = grind ? `${item.id}::${grind}` : item.id;
    setCart((prev) => {
      const existing = prev.find((c) => c.id === key);
      if (existing) {
        return prev.map((c) =>
          c.id === key ? { ...c, quantity: c.quantity + 1 } : c,
        );
      }
      return [
        ...prev,
        {
          id: key,
          menuItemId: item.id,
          name: item.name,
          unitPrice: item.price,
          quantity: 1,
          category: item.category,
          ...(grind ? { grind } : {}),
        },
      ];
    });
  };

  const handleAddCustomDrink = (customItem: CartItem): void => {
    setCart((prev) => [...prev, customItem]);
  };

  const handleUpdateQty = (id: string, delta: number): void => {
    setCart((prev) =>
      prev
        .map((c) => (c.id === id ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0),
    );
  };

  const handleRemoveItem = (id: string): void => {
    setCart((prev) => prev.filter((c) => c.id !== id));
  };

  const bagCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart],
  );

  return (
    <ErrorBoundary>
      <div
        id="top"
        className="min-h-screen bg-alabaster text-espresso transition-colors duration-500 dark:bg-slate-espresso dark:text-alabaster"
      >
        <Header
          ambienceMode={ambienceMode}
          onToggleAmbience={handleToggleAmbience}
          bagCount={bagCount}
          onOpenBag={() => setBagOpen(true)}
        />

        {cafeConfig.announcement && (
          <div className="hairline-border border-b bg-white/70 px-4 py-2 text-center text-xs text-stone-muted dark:bg-surface-dark/80 dark:text-stone-light">
            <span className="tabular-mono mr-2 text-terracotta uppercase">
              {cafeConfig.isOpen ? 'Salon Open' : 'Closed'} · ~
              {cafeConfig.waitMinutes}m prep
            </span>
            <span>{cafeConfig.announcement}</span>
          </div>
        )}

        <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Hero Section */}
          <section className="grid items-center gap-10 py-12 lg:grid-cols-12 lg:py-16">
            <div className="space-y-6 lg:col-span-6">
              <p className="tabular-mono text-xs tracking-[0.2em] text-terracotta uppercase">
                Le Marais · 14 Rue de Bretagne · Paris
              </p>
              <h1 className="font-display text-5xl leading-[1.04] font-semibold tracking-tight sm:text-6xl">
                Honed marble, warm terracotta, &amp; single-origin craft.
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-stone-muted dark:text-stone-light">
                Step inside Maison L&apos;Arceau. Inspect your bespoke pour in
                real-time 3D, select whole-bean harvests, and reserve your seat
                beneath the Parisian arches.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <a
                  href="#atelier"
                  className="inline-flex items-center gap-2 rounded-full bg-terracotta px-6 py-3 text-sm font-medium text-alabaster transition-colors hover:bg-terracotta-hover"
                >
                  Open 3D Atelier
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
                <a
                  href="#reserve"
                  className="hairline-border inline-flex items-center gap-2 rounded-full border bg-white px-6 py-3 text-sm font-medium text-espresso transition-colors hover:border-gold dark:bg-surface-dark dark:text-alabaster"
                >
                  Reserve a Salon Table
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <ErrorBoundary fallbackTitle="3D Hero Scene Paused">
                <HeroCafeScene ambienceMode={ambienceMode} />
              </ErrorBoundary>
            </div>
          </section>

          <MenuSection items={menuItems} onAddToBag={handleAddMenuToBag} />

          <AtelierSection
            ambienceMode={ambienceMode}
            onAddCustomDrink={handleAddCustomDrink}
          />

          <RoasteryShowcaseSection
            ambienceMode={ambienceMode}
            menuItems={menuItems}
            onAddToBag={handleAddMenuToBag}
          />

          <ReservationSection
            ambienceMode={ambienceMode}
            user={user}
            onRequestSignIn={handleRequestSignIn}
            userReservations={userReservations}
          />

          <OwnerDashboard
            user={user}
            onRequestSignIn={handleRequestSignIn}
            onSignOut={handleSignOut}
            menuItems={menuItems}
            cafeConfig={cafeConfig}
          />
        </main>

        <CartDrawer
          isOpen={bagOpen}
          onClose={() => setBagOpen(false)}
          items={cart}
          onUpdateQty={handleUpdateQty}
          onRemoveItem={handleRemoveItem}
          onClearBag={() => setCart([])}
          user={user}
          onRequestSignIn={handleRequestSignIn}
          loyalty={loyalty}
          recentOrders={userOrders}
        />

        <footer className="hairline-border mt-12 border-t py-8">
          <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-4 text-xs text-stone-muted sm:flex-row sm:items-center sm:px-6 lg:px-8 dark:text-stone-light">
            <p>
              © {new Date().getFullYear()} Maison L&apos;Arceau · Le Marais,
              Paris
            </p>
            <p>
              3D Mug asset based on{' '}
              <a
                href="https://sketchfab.com/3d-models/coffee-mug-school-project-5f5ccee1514c440887c072fae8e0d699"
                target="_blank"
                rel="noreferrer"
                className="underline decoration-gold/60 underline-offset-2 hover:text-espresso dark:hover:text-alabaster"
              >
                Coffee Mug (School Project)
              </a>{' '}
              by Ole Gunnar Isager (CC-BY-4.0).
            </p>
          </div>
        </footer>
      </div>
    </ErrorBoundary>
  );
}

export default App;
