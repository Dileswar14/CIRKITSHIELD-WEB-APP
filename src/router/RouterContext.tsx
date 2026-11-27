import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AppRoute, HazardCategory } from '../types/hazard';

const VALID_ROUTES: AppRoute[] = [
  '/',
  '/report',
  '/map',
  '/track',
  '/safety',
  '/about',
  '/admin',
  '/team',
];

function normalizePath(pathname: string): AppRoute {
  const cleaned = pathname.replace(/\/+$/, '') || '/';
  if (VALID_ROUTES.includes(cleaned as AppRoute)) {
    return cleaned as AppRoute;
  }
  return '/';
}

export interface QrAssetParams {
  assetId?: string;
  city?: string;
  zone?: string;
  landmark?: string;
  category?: HazardCategory;
}

function readQueryParams(): QrAssetParams {
  if (typeof window === 'undefined') return {};
  const params = new URLSearchParams(window.location.search);
  const assetId = params.get('asset') || undefined;
  const city = params.get('city') || undefined;
  const zone = params.get('zone') || undefined;
  const landmark = params.get('landmark') || undefined;
  const cat = params.get('cat') as HazardCategory | null;
  const validCats: HazardCategory[] = [
    'broken_wire',
    'transformer_fault',
    'waterlogging_electrical',
    'exposed_sparking_cable',
    'damaged_pole',
  ];
  return {
    assetId,
    city,
    zone,
    landmark,
    category: cat && validCats.includes(cat) ? cat : undefined,
  };
}

export interface NavigationOptions {
  preselectedCategory?: HazardCategory;
  trackingCode?: string;
  qrAsset?: QrAssetParams;
}

interface RouterContextValue {
  route: AppRoute;
  navState: NavigationOptions;
  navigate: (to: AppRoute, options?: NavigationOptions) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

export function RouterProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<AppRoute>(() =>
    normalizePath(typeof window !== 'undefined' ? window.location.pathname : '/')
  );
  const [navState, setNavState] = useState<NavigationOptions>(() => {
    const qr = readQueryParams();
    return qr.assetId || qr.category
      ? { qrAsset: qr, preselectedCategory: qr.category }
      : {};
  });

  useEffect(() => {
    const handlePopState = () => {
      setRoute(normalizePath(window.location.pathname));
      const qr = readQueryParams();
      if (qr.assetId || qr.category) {
        setNavState({ qrAsset: qr, preselectedCategory: qr.category });
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((to: AppRoute, options: NavigationOptions = {}) => {
    const normalized = normalizePath(to);
    setNavState(options);
    const search =
      options.qrAsset?.assetId && normalized === '/report'
        ? `?asset=${encodeURIComponent(options.qrAsset.assetId)}`
        : '';
    const nextUrl = `${normalized}${search}`;
    if (window.location.pathname + window.location.search !== nextUrl) {
      window.history.pushState({}, '', nextUrl);
    }
    setRoute(normalized);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <RouterContext.Provider value={{ route, navState, navigate }}>
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useRouter must be used within RouterProvider');
  return ctx;
}
