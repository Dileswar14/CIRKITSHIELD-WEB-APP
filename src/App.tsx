/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AreaAlertDrawer, AreaAlertToast } from './components/AreaAlertCenter';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { OfflineSyncBanner, RoleRouteGuard } from './components/PwaAndAuthControls';
import { AboutPage } from './pages/AboutPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { HomePage } from './pages/HomePage';
import { MapPage } from './pages/MapPage';
import { ReportPage } from './pages/ReportPage';
import { SafetyPage } from './pages/SafetyPage';
import { TeamDashboardPage } from './pages/TeamDashboardPage';
import { TrackPage } from './pages/TrackPage';
import { RouterProvider, useRouter } from './router/RouterContext';
import { AuthProvider } from './services/authContext';
import { LanguageProvider, useLanguage } from './services/languageContext';
import { ReportProvider } from './services/reportContext';
import { ThemeProvider } from './services/themeContext';

function RouteView() {
  const { route } = useRouter();
  const { t } = useLanguage();

  switch (route) {
    case '/':
      return <HomePage />;
    case '/report':
      return <ReportPage />;
    case '/map':
      return <MapPage />;
    case '/track':
      return <TrackPage />;
    case '/safety':
      return <SafetyPage />;
    case '/about':
      return <AboutPage />;
    case '/admin':
      return (
        <RoleRouteGuard
          requiredRoles={['admin', 'verifier']}
          portalTitle={t('Operations & Verifier Hub', 'संचालन और सत्यापन केंद्र')}
        >
          <AdminDashboardPage />
        </RoleRouteGuard>
      );
    case '/team':
      return (
        <RoleRouteGuard
          requiredRoles={['field_team', 'verifier', 'admin']}
          portalTitle={t('Field Safety Crew Portal', 'फ़ील्ड सुरक्षा टीम पोर्टल')}
        >
          <TeamDashboardPage />
        </RoleRouteGuard>
      );
    default:
      return <HomePage />;
  }
}

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <ReportProvider>
            <RouterProvider>
              <div className="min-h-screen flex flex-col bg-white dark:bg-[#020B1E] text-[#011C4A] dark:text-slate-100 transition-colors duration-150">
                <Navbar />
                <OfflineSyncBanner />
                <main className="flex-1">
                  <RouteView />
                </main>
                <Footer />
                <AreaAlertDrawer />
                <AreaAlertToast />
              </div>
            </RouterProvider>
          </ReportProvider>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
