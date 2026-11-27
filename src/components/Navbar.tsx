import { useState } from 'react';
import { Bell, Globe, LogIn, LogOut, Menu, Moon, Sun, UserCheck, X } from 'lucide-react';
import { OFFICIAL_LOGO_PATH } from '../data/bhilaiSeedData';
import { useRouter } from '../router/RouterContext';
import { useAuth } from '../services/authContext';
import { useLanguage } from '../services/languageContext';
import { useReports } from '../services/reportContext';
import { useTheme } from '../services/themeContext';
import { AppRoute } from '../types/hazard';
import { PwaInstallButton } from './PwaAndAuthControls';

interface NavItem {
  labelEn: string;
  labelHi: string;
  route: AppRoute;
  matchAlso?: AppRoute[];
}

const PRIMARY_NAV_ITEMS: NavItem[] = [
  { labelEn: 'Hazard Map', labelHi: 'खतरा मानचित्र', route: '/map' },
  { labelEn: 'Track Report', labelHi: 'रिपोर्ट ट्रैक', route: '/track' },
  { labelEn: 'Safety Guide', labelHi: 'सुरक्षा गाइड', route: '/safety' },
  { labelEn: 'About', labelHi: 'हमारे बारे में', route: '/about' },
  { labelEn: 'Operations', labelHi: 'संचालन', route: '/admin', matchAlso: ['/team'] },
];

const MOBILE_ALL_ROUTES: { labelEn: string; labelHi: string; route: AppRoute }[] = [
  { labelEn: 'Home', labelHi: 'होम', route: '/' },
  { labelEn: 'Report a Hazard', labelHi: 'खतरा रिपोर्ट करें', route: '/report' },
  { labelEn: 'Public Hazard Map', labelHi: 'सार्वजनिक खतरा मानचित्र', route: '/map' },
  { labelEn: 'Track a Report', labelHi: 'रिपोर्ट ट्रैक करें', route: '/track' },
  { labelEn: 'Safety Guidelines', labelHi: 'सुरक्षा दिशानिर्देश', route: '/safety' },
  { labelEn: 'About CIRKITSHIELD', labelHi: 'CIRKITSHIELD के बारे में', route: '/about' },
  { labelEn: 'Admin Dashboard', labelHi: 'एडमिन डैशबोर्ड', route: '/admin' },
  { labelEn: 'Field Team Dashboard', labelHi: 'फ़ील्ड टीम डैशबोर्ड', route: '/team' },
];

export function Navbar() {
  const { route, navigate } = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { lang, toggleLang, t } = useLanguage();
  const { session, signInWithGoogle, logout, signingIn } = useAuth();
  const { unreadCount, openAlertBox } = useReports();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (target: AppRoute) => {
    setMobileOpen(false);
    navigate(target);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#04122E]/95 backdrop-blur-sm border-b border-slate-200 dark:border-[#1B3A75]/60 transition-colors duration-150">
      <div className="max-w-[1200px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-3 lg:gap-6">
        {/* Zone 1: Single-line Brand Logo & Split-Tone Wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleNav('/');
          }}
          className="inline-flex items-center gap-2 sm:gap-2.5 whitespace-nowrap shrink-0 group"
          aria-label="CIRKITSHIELD Home"
        >
          <img
            src={OFFICIAL_LOGO_PATH}
            alt="CIRKITSHIELD official shield logo"
            className="w-[54px] h-[58px] sm:w-[65px] sm:h-[70px] pl-0 ml-0 object-contain shrink-0 logo-dark-adaptive"
          />
          <span className="-ml-[15px] sm:-ml-[19px] font-display text-base sm:text-lg font-bold tracking-[0.04em]">
            <span className="text-[#011C4A] dark:text-white">CIRKIT</span>
            <span className="text-[#0064FE] dark:text-[#3B82F6]">SHIELD</span>
          </span>
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-5 xl:gap-6 text-sm font-medium text-slate-600 dark:text-slate-300"
        >
          {PRIMARY_NAV_ITEMS.map((item) => {
            const isActive =
              route === item.route ||
              (item.matchAlso ? item.matchAlso.includes(route) : false);
            return (
              <a
                key={item.route}
                href={item.route}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(item.route);
                }}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 ${
                  isActive
                    ? 'text-[#011C4A] dark:text-white font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#0064FE] dark:hover:text-[#60A5FA]'
                }`}
              >
                {t(item.labelEn, item.labelHi)}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[21px] h-0.5 bg-gradient-to-r from-[#011C4A] via-[#0064FE] to-[#FF9C00] dark:from-[#3B82F6] dark:via-[#0064FE] dark:to-[#FF9C00]"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Language + Alerts + Theme + Auth + CTA */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="hidden xl:block">
            <PwaInstallButton />
          </div>

          <button
            type="button"
            onClick={toggleLang}
            aria-label={lang === 'en' ? 'Switch language to Hindi' : 'Switch language to English'}
            title={lang === 'en' ? 'हिन्दी में देखें' : 'View in English'}
            className="inline-flex items-center gap-1 px-2.5 h-10 rounded-lg border border-slate-200 dark:border-[#1E3A73] bg-[#F3F6FB] dark:bg-[#0A1E46] text-xs font-bold text-[#011C4A] dark:text-white hover:bg-slate-200/70 dark:hover:bg-[#10295B] transition-colors cursor-pointer shrink-0"
          >
            <Globe className="w-3.5 h-3.5 text-[#0064FE] dark:text-[#60A5FA]" aria-hidden="true" />
            <span>{lang === 'en' ? 'हिं' : 'EN'}</span>
          </button>

          <button
            type="button"
            onClick={() => openAlertBox()}
            aria-label={`Open local area hazard alerts (${unreadCount} unread)`}
            title={t('Local Area Alerts & Proof Box', 'स्थानीय क्षेत्र अलर्ट बॉक्स')}
            className="relative inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 dark:border-[#1E3A73] bg-[#F3F6FB] dark:bg-[#0A1E46] text-[#011C4A] dark:text-white hover:bg-slate-200/70 dark:hover:bg-[#10295B] transition-colors cursor-pointer shrink-0"
          >
            <Bell className="w-4 h-4 text-[#FF6500] dark:text-[#FF9C00]" aria-hidden="true" />
            {unreadCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FF6500] text-white text-[10px] font-mono font-bold flex items-center justify-center tabular-nums shadow-xs">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to Day Mode' : 'Switch to Dark Mode'}
            title={theme === 'dark' ? 'Day Mode' : 'Dark Mode'}
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 dark:border-[#1E3A73] bg-[#F3F6FB] dark:bg-[#0A1E46] text-[#011C4A] dark:text-[#FF9C00] hover:bg-slate-200/70 dark:hover:bg-[#10295B] transition-colors cursor-pointer shrink-0"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          {session.isAuthenticated ? (
            <button
              type="button"
              onClick={logout}
              title={`${session.displayName} (${session.role}) · ${t('Click to sign out', 'साइन आउट करें')}`}
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 h-10 rounded-lg border border-emerald-200 dark:border-emerald-700/50 bg-emerald-50/70 dark:bg-emerald-950/35 text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/50 transition-colors cursor-pointer shrink-0"
            >
              <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="max-w-[76px] truncate uppercase font-mono text-[11px]">
                {session.role === 'field_team' ? 'FIELD' : session.role}
              </span>
              <LogOut className="w-3 h-3 opacity-75" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={signInWithGoogle}
              disabled={signingIn}
              title={t('Sign in with Google for Cloud Sync & Staff Roles', 'Google से साइन इन करें')}
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 h-10 rounded-lg border border-slate-200 dark:border-[#1E3A73] bg-[#F3F6FB] dark:bg-[#0A1E46] text-xs font-semibold text-[#011C4A] dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-[#10295B] transition-colors cursor-pointer shrink-0 disabled:opacity-60"
            >
              <LogIn className="w-3.5 h-3.5 text-[#0064FE] dark:text-[#60A5FA]" aria-hidden="true" />
              <span>{t('Sign In', 'लॉगिन')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleNav('/report')}
            className="hidden sm:inline-flex items-center justify-center px-3.5 py-2 min-h-[40px] text-sm font-semibold text-white bg-[#0064FE] hover:bg-[#0052D4] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t('Report a Hazard', 'खतरा रिपोर्ट करें')}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 text-[#011C4A] dark:text-slate-100 hover:bg-[#F3F6FB] dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden bg-white dark:bg-[#04122E] border-t border-slate-200 dark:border-[#1B3A75]/60 px-4 py-4 space-y-1.5"
        >
          {MOBILE_ALL_ROUTES.map((item) => {
            const isActive = route === item.route;
            return (
              <a
                key={item.route}
                href={item.route}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(item.route);
                }}
                className={`block px-3 py-2.5 min-h-[44px] rounded-lg text-sm font-medium transition-colors ${
                  item.route === '/report'
                    ? 'bg-[#0064FE] text-white font-semibold mt-2'
                    : isActive
                      ? 'bg-[#F3F6FB] dark:bg-slate-800 text-[#011C4A] dark:text-white font-semibold'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-[#F3F6FB] dark:hover:bg-slate-800/70'
                }`}
              >
                {t(item.labelEn, item.labelHi)}
              </a>
            );
          })}

          <div className="pt-2 flex flex-wrap items-center gap-2">
            <PwaInstallButton />
            {session.isAuthenticated ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  void logout();
                }}
                className="px-3 py-2 rounded-lg border border-emerald-300 dark:border-emerald-700/60 text-xs font-semibold text-emerald-700 dark:text-emerald-300 cursor-pointer"
              >
                {session.displayName} ({session.role}) · {t('Sign Out', 'लॉगआउट')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  void signInWithGoogle();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3A73] text-xs font-semibold text-[#011C4A] dark:text-white cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-[#0064FE]" />
                <span>{t('Sign in with Google', 'Google से साइन इन करें')}</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              openAlertBox();
            }}
            className="w-full text-left px-3 py-2.5 min-h-[44px] rounded-lg text-sm font-semibold text-[#FF6500] dark:text-[#FF9C00] bg-orange-50/70 dark:bg-[#261206]/60 flex items-center justify-between cursor-pointer"
          >
            <span>{t('Local Area Alert Box', 'स्थानीय क्षेत्र अलर्ट बॉक्स')}</span>
            {unreadCount > 0 && (
              <span className="font-mono text-xs tabular-nums">
                {unreadCount} {t('new', 'नया')}
              </span>
            )}
          </button>
        </nav>
      )}
    </header>
  );
}
