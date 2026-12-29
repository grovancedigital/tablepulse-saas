import React, { useEffect, useState } from 'react';
import { PlatformProvider } from './context/PlatformContext';
import PublicWebsite, { AppRoute } from './pages/PublicWebsite';
import RegisterPage from './pages/RegisterPage';
import PartnerLoginPage from './pages/PartnerLoginPage';
import CustomerTablePage from './pages/CustomerTablePage';
import RestaurantOSPage from './pages/RestaurantOSPage';
import MasterAdminPage from './pages/MasterAdminPage';

function parseUrlRoute(): AppRoute {
  if (typeof window === 'undefined') return { name: 'home' };
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view');
  const portal = params.get('portal');

  if (portal === 'master-ctrl' || view === 'admin') {
    return { name: 'admin' };
  }
  if (view === 'register') return { name: 'register', planId: params.get('plan') || undefined };
  if (view === 'login') return { name: 'login' };
  if (view === 'dashboard') return { name: 'dashboard', tab: params.get('tab') || 'overview' };
  if (view === 'table') {
    return {
      name: 'table',
      slug: params.get('r') || 'pizza-house',
      tableNumber: Number(params.get('t')) || 1,
    };
  }
  return { name: 'home' };
}

function Router() {
  const [route, setRoute] = useState<AppRoute>(parseUrlRoute);

  const navigate = (next: AppRoute) => {
    setRoute(next);
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams();
      if (next.name === 'admin') {
        params.set('portal', 'master-ctrl');
      } else if (next.name === 'register') {
        params.set('view', 'register');
        if (next.planId) params.set('plan', next.planId);
      } else if (next.name === 'login') {
        params.set('view', 'login');
      } else if (next.name === 'dashboard') {
        params.set('view', 'dashboard');
        if (next.tab) params.set('tab', next.tab);
      } else if (next.name === 'table') {
        params.set('view', 'table');
        params.set('r', next.slug);
        params.set('t', String(next.tableNumber));
      }
      const qs = params.toString();
      window.history.pushState({}, '', qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
    }
  };

  useEffect(() => {
    const onPop = () => setRoute(parseUrlRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  switch (route.name) {
    case 'register':
      return <RegisterPage initialPlanId={route.planId} onNavigate={navigate} />;
    case 'login':
      return <PartnerLoginPage onNavigate={navigate} />;
    case 'dashboard':
      return <RestaurantOSPage initialTab={route.tab} onNavigate={navigate} />;
    case 'table':
      return <CustomerTablePage slug={route.slug} tableNumber={route.tableNumber} />;
    case 'admin':
      return <MasterAdminPage onNavigate={navigate} />;
    default:
      return <PublicWebsite onNavigate={navigate} />;
  }
}

export default function App() {
  return (
    <PlatformProvider>
      <Router />
    </PlatformProvider>
  );
}
