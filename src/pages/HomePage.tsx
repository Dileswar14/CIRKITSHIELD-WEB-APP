import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  MapPin,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  HAZARD_CATEGORIES,
  OFFICIAL_LOGO_PATH,
} from '../data/bhilaiSeedData';
import { useRouter } from '../router/RouterContext';
import { useLanguage } from '../services/languageContext';
import { useReports } from '../services/reportContext';
import { CategoryIcon } from '../components/StatusText';
import { HazardCategory } from '../types/hazard';

const CATEGORY_ORDER: HazardCategory[] = [
  'broken_wire',
  'transformer_fault',
  'waterlogging_electrical',
  'exposed_sparking_cable',
  'damaged_pole',
];

export function HomePage() {
  const { navigate } = useRouter();
  const { lang, setLang, t } = useLanguage();
  const { reports, unreadCount, openAlertBox } = useReports();
  const [heroImgError, setHeroImgError] = useState(false);
  const [safetyImgError, setSafetyImgError] = useState(false);

  const activeCount = reports.filter((r) => r.status !== 'resolved').length;
  const criticalCount = reports.filter(
    (r) => r.status !== 'resolved' && r.severity === 'critical'
  ).length;
  const pendingVerificationCount = reports.filter(
    (r) => r.status === 'field_cleared_pending_verification'
  ).length;
  const resolvedCount = reports.filter((r) => r.status === 'resolved').length;

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-white dark:bg-[#020B1E] border-b border-slate-200 dark:border-[#1B3A75]/60">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-8 pb-12 lg:py-14">
          {/* Sub-hero utility line: Location context & Bilingual Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              <span>All-India Coverage (Pilot Hub: Bhilai, Chhattisgarh)</span>
              <span aria-hidden="true">·</span>
              <span>Civic Electrical Safety Platform</span>
            </div>

            <div
              role="group"
              aria-label="Language selector"
              className="inline-flex items-center p-1 bg-[#F3F6FB] dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73] rounded-lg"
            >
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  lang === 'en'
                    ? 'bg-white dark:bg-[#0E2656] text-[#011C4A] dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#011C4A] dark:hover:text-white'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLang('hi')}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap font-hindi ${
                  lang === 'hi'
                    ? 'bg-white dark:bg-[#0E2656] text-[#011C4A] dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#011C4A] dark:hover:text-white'
                }`}
              >
                हिन्दी
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            {/* Left Copy Column */}
            <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
              <div className="space-y-5">
                <div className="inline-flex items-center gap-2 sm:gap-3 pl-[2px] max-w-full">
                  <img
                    src={OFFICIAL_LOGO_PATH}
                    alt="CIRKITSHIELD official logo"
                    className="h-[44px] sm:h-[52px] -mr-[14px] sm:-mr-[19px] w-auto object-contain shrink-0 logo-dark-adaptive"
                  />
                  <div className="min-w-0 text-xs text-slate-600 dark:text-slate-300 leading-snug">
                    <div className="min-h-[18.48px] -mb-[4px] font-display text-sm sm:text-base font-bold tracking-[0.04em] whitespace-nowrap">
                      <span className="text-[#011C4A] dark:text-white mr-0">CIRKIT</span>
                      <span className="text-[#0064FE] dark:text-[#3B82F6] pl-0">SHIELD</span>
                    </div>
                    <div className="-mr-[1px] ml-0 min-h-[21.49px] font-display text-[9.5px] sm:text-xs font-semibold text-[#FF6500] dark:text-[#FF9C00] whitespace-nowrap">
                      Detect Early. Alert Instantly. Protect Lives.
                    </div>
                  </div>
                </div>

                {lang === 'en' ? (
                  <>
                    <h1 className="text-[clamp(2.15rem,3.8vw,3.35rem)] font-bold tracking-tight text-[#011C4A] dark:text-white leading-[1.12]">
                      Urban electrical hazard reporting for safer streets across India.
                    </h1>
                    <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                      Report exposed cables, hanging wires, flooded feeder pillars, and
                      damaged poles from any city or PIN code in India. View public
                      hazard zones, track inspection progress, and follow safety rules.
                    </p>
                  </>
                ) : (
                  <>
                    <h1 className="text-[clamp(2rem,3.6vw,3.1rem)] font-bold tracking-tight text-[#011C4A] dark:text-white leading-[1.2] font-hindi">
                      सुरक्षित भारत के लिए शहरी विद्युत जोखिम रिपोर्टिंग मंच।
                    </h1>
                    <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl font-hindi">
                      भारत के किसी भी शहर या पिन कोड से लटकते तार, ट्रांसफार्मर खराबी, जलभराव
                      के पास बिजली उपकरण और क्षतिग्रस्त खंभों की सूचना दें। सार्वजनिक जोखिम मानचित्र
                      देखें और सुरक्षा निर्देशों का पालन करें।
                    </p>
                  </>
                )}
              </div>

              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => navigate('/report')}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] text-sm font-semibold text-white bg-[#0064FE] hover:bg-[#0052D4] rounded-lg transition-colors duration-150 cursor-pointer whitespace-nowrap"
                  >
                    <span>
                      {lang === 'en' ? 'Report a Hazard' : 'खतरे की रिपोर्ट करें'}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate('/map')}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold text-[#011C4A] dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-[#F3F6FB] dark:hover:bg-slate-800 rounded-lg transition-colors duration-150 cursor-pointer whitespace-nowrap"
                  >
                    <MapPin className="w-4 h-4 text-[#0064FE] dark:text-blue-400" aria-hidden="true" />
                    <span>
                      {lang === 'en' ? 'View Hazard Map' : 'जोखिम मानचित्र देखें'}
                    </span>
                  </button>
                </div>

                {/* Live-wire caution inline notice */}
                <div className="flex items-start gap-2.5 pt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  <AlertTriangle
                    className="w-4 h-4 text-[#FF6500] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    {lang === 'en'
                      ? 'Safety first: Maintain at least 10 meters from any downed or sagging wire. Treat every damaged conductor as energized—no visual check or AI system can confirm a wire is safe.'
                      : 'सुरक्षा सर्वप्रथम: किसी भी टूटे या लटकते तार से कम से कम 10 मीटर दूर रहें। हर क्षतिग्रस्त तार को करंट युक्त मानें।'}
                  </span>
                </div>
              </div>
            </div>

            {/* Right Visual Column */}
            <div className="lg:col-span-6 flex flex-col">
              <div className="relative flex-1 min-h-[280px] lg:min-h-[380px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#011C4A]">
                {!heroImgError ? (
                  <img
                    src="/src/assets/images/hero_bhilai_civic_grid_1795703666179.jpg"
                    alt="Modern Bhilai urban civic street and electrical pole infrastructure at dusk"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-white bg-gradient-to-br from-[#011C4A] to-[#003486]">
                    <ShieldAlert className="w-12 h-12 text-[#FF9C00] mb-3" />
                    <p className="text-sm font-medium">
                      Bhilai Urban Electrical Infrastructure Overview
                    </p>
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#011C4A]/90 via-[#011C4A]/55 to-transparent p-5">
                  <p className="text-xs text-white/95 font-medium">
                    Bhilai Civic Corridor · Public street-level hazard visibility &amp;
                    verified incident tracking
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Column Clearly Labelled Demo Statistics Row */}
          <div className="mt-10 pt-8 border-t border-slate-200 dark:border-[#1B3A75]/60">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-sm font-semibold text-[#011C4A] dark:text-slate-100">
                {t(
                  'Live Grid Safety Overview (Pan-India & Bhilai Pilot)',
                  'लाइव ग्रिड सुरक्षा अवलोकन (पूरे भारत और भिलाई पायलट)'
                )}
              </h2>
              <button
                type="button"
                onClick={() => openAlertBox()}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FF6500] dark:text-[#FF9C00] hover:underline cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {t('Open Local Area Alert Box', 'स्थानीय क्षेत्र अलर्ट बॉक्स खोलें')}
                  {unreadCount > 0 ? ` (${unreadCount} ${t('new', 'नया')})` : ''} &rarr;
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <button
                type="button"
                onClick={() => navigate('/map')}
                className="text-left bg-gradient-to-br from-[#F3F6FB] to-white dark:from-[#071636] dark:to-[#041029] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 border-t-[#011C4A] dark:border-t-[#60A5FA] rounded-xl p-4 sm:p-5 hover:-translate-y-0.5 hover:shadow-md transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-600 dark:text-slate-300 font-semibold">
                    Active Issues
                  </span>
                  <span className="w-8 h-8 rounded-lg bg-[#011C4A]/10 dark:bg-[#3B82F6]/20 text-[#011C4A] dark:text-[#60A5FA] flex items-center justify-center">
                    <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                  </span>
                </div>
                <div className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#011C4A] dark:text-white tabular-nums">
                  {activeCount}
                </div>
                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Open hazards being tracked &rarr;
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate('/map')}
                className="text-left bg-gradient-to-br from-orange-50/85 to-white dark:from-[#261206]/75 dark:to-[#071636] border border-orange-200/80 dark:border-[#FF6500]/40 border-t-4 border-t-[#FF6500] rounded-xl p-4 sm:p-5 hover:-translate-y-0.5 hover:shadow-md transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[#9A3412] dark:text-orange-200 font-semibold">
                    Urgent Danger
                  </span>
                  <span className="w-8 h-8 rounded-lg bg-[#FF6500]/15 text-[#FF6500] dark:text-[#FF9C00] flex items-center justify-center">
                    <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                  </span>
                </div>
                <div className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#FF6500] dark:text-[#FF9C00] tabular-nums">
                  {criticalCount}
                </div>
                <div className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  Flagged for immediate crew priority
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate('/track')}
                className="text-left bg-gradient-to-br from-blue-50/90 to-white dark:from-[#0A2252]/90 dark:to-[#071636] border border-blue-200/80 dark:border-[#0064FE]/45 border-t-4 border-t-[#0064FE] rounded-xl p-4 sm:p-5 hover:-translate-y-0.5 hover:shadow-md transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[#011C4A] dark:text-blue-200 font-semibold">
                    Checking Fix
                  </span>
                  <span className="w-8 h-8 rounded-lg bg-[#0064FE]/15 text-[#0064FE] dark:text-[#60A5FA] flex items-center justify-center">
                    <MapPin className="w-4 h-4" aria-hidden="true" />
                  </span>
                </div>
                <div className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#0064FE] dark:text-[#60A5FA] tabular-nums">
                  {pendingVerificationCount}
                </div>
                <div className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  Cleared, awaiting supervisor check
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate('/track')}
                className="text-left bg-gradient-to-br from-emerald-50/80 to-white dark:from-emerald-950/40 dark:to-[#071636] border border-emerald-200/80 dark:border-emerald-500/35 border-t-4 border-t-emerald-500 rounded-xl p-4 sm:p-5 hover:-translate-y-0.5 hover:shadow-md transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-emerald-900 dark:text-emerald-200 font-semibold">
                    Safely Solved
                  </span>
                  <span className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  </span>
                </div>
                <div className="mt-2 font-display text-2xl sm:text-3xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {resolvedCount}
                </div>
                <div className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  Verified with Before &amp; After proof
                </div>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Hazard Categories Section */}
      <section className="py-14 bg-white dark:bg-[#020B1E]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div className="space-y-2 max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#011C4A] dark:text-white">
                {lang === 'en'
                  ? 'Electrical Hazard Categories Covered'
                  : 'रिपोर्ट किए जाने वाले प्रमुख विद्युत जोखिम'}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
                {lang === 'en'
                  ? 'Select a category below to pre-fill a citizen hazard report or review minimum safe observation distances.'
                  : 'नागरिक रिपोर्ट दर्ज करने या सुरक्षित दूरी के नियम देखने के लिए नीचे दी गई श्रेणी चुनें।'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/safety')}
              className="text-sm font-semibold text-[#0064FE] dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Read full safety guidelines &rarr;
            </button>
          </div>

          <div className="flex flex-wrap items-stretch justify-center gap-6">
            {CATEGORY_ORDER.map((catId) => {
              const cat = HAZARD_CATEGORIES[catId];
              const themeMap: Record<
                HazardCategory,
                {
                  topBorder: string;
                  surface: string;
                  iconBox: string;
                  distanceText: string;
                  ctaClass: string;
                }
              > = {
                broken_wire: {
                  topBorder: 'border-t-4 border-t-[#FF6500]',
                  surface:
                    'bg-gradient-to-br from-orange-50/75 via-white to-[#F3F6FB]/50 dark:from-[#261206]/65 dark:via-[#071636] dark:to-[#041029]',
                  iconBox:
                    'bg-gradient-to-br from-[#FF9C00] to-[#FF6500] text-white shadow-sm',
                  distanceText: 'text-[#FF6500] dark:text-[#FF9C00]',
                  ctaClass: 'text-[#FF6500] dark:text-[#FF9C00]',
                },
                transformer_fault: {
                  topBorder: 'border-t-4 border-t-[#FF9C00]',
                  surface:
                    'bg-gradient-to-br from-amber-50/75 via-white to-[#F3F6FB]/50 dark:from-[#261906]/55 dark:via-[#071636] dark:to-[#041029]',
                  iconBox:
                    'bg-gradient-to-br from-[#FF9C00] to-[#FF6500] text-white shadow-sm',
                  distanceText: 'text-[#D97706] dark:text-[#FF9C00]',
                  ctaClass: 'text-[#D97706] dark:text-[#FF9C00]',
                },
                waterlogging_electrical: {
                  topBorder: 'border-t-4 border-t-[#0064FE]',
                  surface:
                    'bg-gradient-to-br from-blue-50/80 via-white to-[#F3F6FB]/70 dark:from-[#0A2356]/80 dark:via-[#071636] dark:to-[#041029]',
                  iconBox:
                    'bg-gradient-to-br from-[#0064FE] to-[#011C4A] text-white shadow-sm',
                  distanceText: 'text-[#0064FE] dark:text-[#60A5FA]',
                  ctaClass: 'text-[#0064FE] dark:text-[#60A5FA]',
                },
                exposed_sparking_cable: {
                  topBorder: 'border-t-4 border-t-[#FF6500]',
                  surface:
                    'bg-gradient-to-br from-orange-50/70 via-white to-amber-50/40 dark:from-[#281306]/65 dark:via-[#071636] dark:to-[#041029]',
                  iconBox:
                    'bg-gradient-to-br from-[#FF6500] to-[#FF9C00] text-white shadow-sm',
                  distanceText: 'text-[#FF6500] dark:text-[#FF9C00]',
                  ctaClass: 'text-[#FF6500] dark:text-[#FF9C00]',
                },
                damaged_pole: {
                  topBorder: 'border-t-4 border-t-[#011C4A] dark:border-t-[#3B82F6]',
                  surface:
                    'bg-gradient-to-br from-[#F3F6FB] via-white to-blue-50/50 dark:from-[#0C2454]/80 dark:via-[#071636] dark:to-[#041029]',
                  iconBox:
                    'bg-gradient-to-br from-[#011C4A] to-[#0064FE] text-white shadow-sm',
                  distanceText: 'text-[#011C4A] dark:text-[#93C5FD]',
                  ctaClass: 'text-[#0064FE] dark:text-[#60A5FA]',
                },
              };
              const cardTheme = themeMap[cat.id];

              return (
                <article
                  key={cat.id}
                  onClick={() =>
                    navigate('/report', { preselectedCategory: cat.id })
                  }
                  className={`w-full md:w-[calc(50%-0.75rem)] lg:w-[calc(33.333%-1rem)] flex flex-col justify-between p-6 rounded-2xl border border-slate-200 dark:border-[#1E3A73]/80 ${cardTheme.topBorder} ${cardTheme.surface} hover:border-[#0064FE]/70 hover:-translate-y-1 hover:shadow-lg transition-all duration-200 cursor-pointer group`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${cardTheme.iconBox}`}
                      >
                        <CategoryIcon category={cat.id} className="w-5 h-5" />
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold">
                          Safe Distance
                        </div>
                        <div
                          className={`text-sm font-display font-bold tabular-nums ${cardTheme.distanceText}`}
                        >
                          Stay {cat.safeDistanceMeters}m+ Away
                        </div>
                      </div>
                    </div>

                    <h3 className="text-lg font-bold text-[#011C4A] dark:text-white group-hover:text-[#0064FE] dark:group-hover:text-[#60A5FA] transition-colors min-h-[3.25rem] flex items-start">
                      <span>{lang === 'en' ? cat.label : cat.labelHi}</span>
                    </h3>

                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {lang === 'en' ? cat.description : cat.descriptionHi}
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-slate-200/80 dark:border-[#1E3A73]/60 flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      {cat.defaultSeverity === 'critical'
                        ? 'Urgent Safety Risk'
                        : 'High Priority Risk'}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate('/report', { preselectedCategory: cat.id });
                      }}
                      className={`text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${cardTheme.ctaClass}`}
                    >
                      <span>{lang === 'en' ? 'Report This Now' : 'रिपोर्ट करें'}</span>
                      <ArrowRight
                        className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="py-14 bg-[#F3F6FB] dark:bg-[#04122E] border-y border-slate-200 dark:border-[#1B3A75]/60">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-10 space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#011C4A] dark:text-white">
              {t('How CIRKITSHIELD Works (4 Simple Steps)', 'CIRKITSHIELD कैसे काम करता है (4 आसान चरण)')}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
              {t(
                'Easy for any citizen to report in under a minute—with clear photo proof and verified safety checks before any issue is closed.',
                'कोई भी नागरिक एक मिनट से कम समय में रिपोर्ट दर्ज कर सकता है—स्पष्ट फ़ोटो और सत्यापित सुरक्षा जांच के साथ।'
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 border-t-[#0064FE] rounded-2xl p-6 space-y-3 hover:-translate-y-0.5 hover:shadow-md transition-all">
              <div className="flex items-center justify-between">
                <span className="w-9 h-9 rounded-xl bg-[#0064FE] text-white font-display text-sm font-bold flex items-center justify-center">
                  01
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0064FE] dark:text-[#60A5FA]">
                  Step 1 · Citizen
                </span>
              </div>
              <h3 className="text-base font-bold text-[#011C4A] dark:text-white">
                Spot &amp; Report Safely
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Stand 10m+ away, pick your city or PIN code, snap a live photo, and
                get a tracking ID instantly. Your phone &amp; name stay private.
              </p>
            </div>

            <div className="bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 border-t-[#FF9C00] rounded-2xl p-6 space-y-3 hover:-translate-y-0.5 hover:shadow-md transition-all">
              <div className="flex items-center justify-between">
                <span className="w-9 h-9 rounded-xl bg-[#FF9C00] text-[#011C4A] font-display text-sm font-bold flex items-center justify-center">
                  02
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#D97706] dark:text-[#FF9C00]">
                  Step 2 · Triage
                </span>
              </div>
              <h3 className="text-base font-bold text-[#011C4A] dark:text-white">
                Prioritize &amp; Assign Team
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Coordinators check how urgent the hazard is and dispatch the nearest
                available sector field team right away.
              </p>
            </div>

            <div className="bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 border-t-[#FF6500] rounded-2xl p-6 space-y-3 hover:-translate-y-0.5 hover:shadow-md transition-all">
              <div className="flex items-center justify-between">
                <span className="w-9 h-9 rounded-xl bg-[#FF6500] text-white font-display text-sm font-bold flex items-center justify-center">
                  03
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#FF6500] dark:text-[#FF9C00]">
                  Step 3 · Field Fix
                </span>
              </div>
              <h3 className="text-base font-bold text-[#011C4A] dark:text-white">
                Repair &amp; Upload Proof
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                The field team completes a 4-point safety checklist and uploads an
                After photo so everyone can see the fix.
              </p>
            </div>

            <div className="bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 border-t-emerald-500 rounded-2xl p-6 space-y-3 hover:-translate-y-0.5 hover:shadow-md transition-all">
              <div className="flex items-center justify-between">
                <span className="w-9 h-9 rounded-xl bg-emerald-600 text-white font-display text-sm font-bold flex items-center justify-center">
                  04
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Step 4 · Verified
                </span>
              </div>
              <h3 className="text-base font-bold text-[#011C4A] dark:text-white">
                Verified &amp; Closed Safe
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                A supervisor checks the Before &amp; After photos and checklist before
                marking the hazard safely resolved.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Public Safety Awareness Section */}
      <section className="py-14 bg-white dark:bg-[#020B1E]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5">
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#F3F6FB] dark:bg-slate-900 aspect-[4/3]">
                {!safetyImgError ? (
                  <img
                    src="/src/assets/images/safety_urban_transformer_1795703664010.jpg"
                    alt="Fenced urban electrical distribution transformer enclosure with yellow safety perimeter markings"
                    referrerPolicy="no-referrer"
                    onError={() => setSafetyImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-[#011C4A] dark:text-slate-100">
                    <ShieldCheck className="w-10 h-10 text-[#0064FE] mb-2" />
                    <span className="text-sm font-medium">
                      Urban Transformer Safety Perimeter Reference
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-7 space-y-5">
              <div className="text-xs font-semibold text-[#FF6500] dark:text-orange-400">
                Public Electrical Safety Awareness · जन सुरक्षा जागरूकता
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#011C4A] dark:text-white">
                Treat every damaged wire as live. Keep clear before reporting.
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                A quiet or motionless wire can still carry lethal high voltage, and wet
                pavement around poles or transformers during monsoon rains can conduct
                stray current several meters away. Neither human eyesight nor any
                automated software can verify whether a cable is de-energized.
              </p>

              <div className="p-4 rounded-xl bg-[#F3F6FB] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <p className="text-sm font-semibold text-[#011C4A] dark:text-white font-hindi">
                  आपातकालीन सुरक्षा नियम:
                </p>
                <p className="text-sm text-slate-700 dark:text-slate-300 font-hindi leading-relaxed">
                  किसी भी गिरे हुए तार, चिंगारी छोड़ते बॉक्स या जलभराव वाले खंभे को कभी न छुएं। कम से कम
                  10 से 15 मीटर की दूरी बनाए रखें और तत्काल 112 पर आपातकालीन सहायता लें।
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => navigate('/safety')}
                  className="inline-flex items-center justify-center px-5 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-[#011C4A] dark:bg-[#0064FE] hover:bg-[#022b6e] dark:hover:bg-[#0052D4] rounded-lg transition-colors cursor-pointer"
                >
                  Explore Safety Guidelines
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/track')}
                  className="text-sm font-semibold text-[#0064FE] dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Track an existing report &rarr;
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
