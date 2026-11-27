import { useEffect, useState } from 'react';
import {
  CloudOff,
  Download,
  Lock,
  LogIn,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Wifi,
} from 'lucide-react';
import { BOOTSTRAP_ADMIN_EMAIL, useAuth, UserRole } from '../services/authContext';
import { useLanguage } from '../services/languageContext';
import { useReports } from '../services/reportContext';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PwaInstallButton() {
  const { t } = useLanguage();
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showIosHelp, setShowIosHelp] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true
    ) {
      setIsStandalone(true);
      return;
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (isStandalone) return null;

  const isIos =
    typeof navigator !== 'undefined' &&
    /iphone|ipad|ipod/i.test(navigator.userAgent);

  if (!deferredPrompt && !isIos) return null;

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') setDeferredPrompt(null);
    } else if (isIos) {
      setShowIosHelp((prev) => !prev);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleInstall}
        className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg border border-[#0064FE]/35 bg-[#0064FE]/8 dark:bg-[#0064FE]/20 text-xs font-semibold text-[#0064FE] dark:text-[#60A5FA] hover:bg-[#0064FE]/15 transition-colors cursor-pointer whitespace-nowrap"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{t('Install App', 'ऐप इंस्टॉल करें')}</span>
      </button>

      {showIosHelp && (
        <div className="absolute right-0 mt-2 w-64 p-3 rounded-xl bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73] shadow-xl text-xs text-slate-700 dark:text-slate-200 z-50">
          <div className="font-bold text-[#011C4A] dark:text-white mb-1">
            {t('Install Field App on iOS', 'iPhone पर ऐप इंस्टॉल करें')}
          </div>
          <p>
            {t(
              'Tap the Safari Share button, then choose "Add to Home Screen".',
              'Safari Share बटन दबाएँ और "Add to Home Screen" चुनें।'
            )}
          </p>
        </div>
      )}
    </div>
  );
}

export function OfflineSyncBanner() {
  const { t } = useLanguage();
  const {
    reports,
    offlineQueueCount,
    failedSyncCount,
    flushOfflineQueue,
    retryReportSync,
    cloudConnected,
  } = useReports();
  const [online, setOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const totalPendingCount = Math.max(offlineQueueCount, failedSyncCount);
  if (online && totalPendingCount === 0) return null;

  const handleSyncAll = async () => {
    setSyncing(true);
    try {
      await flushOfflineQueue();
      const remainingFailed = reports.filter((r) => r.syncStatus === 'failed');
      for (const rep of remainingFailed) {
        await retryReportSync(rep.id);
      }
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div
      role="status"
      className={`border-b px-4 py-2 text-xs font-medium flex flex-wrap items-center justify-center gap-3 ${
        !online
          ? 'bg-amber-50 dark:bg-[#261906] border-amber-200 dark:border-[#FF9C00]/40 text-amber-900 dark:text-amber-200'
          : failedSyncCount > 0
            ? 'bg-orange-50 dark:bg-[#261206] border-orange-200 dark:border-[#FF6500]/40 text-[#011C4A] dark:text-orange-100'
            : 'bg-blue-50 dark:bg-[#0A2252] border-blue-200 dark:border-[#0064FE]/40 text-[#011C4A] dark:text-blue-100'
      }`}
    >
      {!online ? (
        <>
          <CloudOff className="w-4 h-4 text-[#FF6500]" />
          <span>
            {t(
              `Offline Field Mode active. ${totalPendingCount} queued report(s) will sync automatically when signal returns.`,
              `ऑफ़लाइन फ़ील्ड मोड चालू है। इंटरनेट वापस आने पर ${totalPendingCount} रिपोर्ट अपने-आप सिंक हो जाएँगी।`
            )}
          </span>
        </>
      ) : (
        <>
          <Wifi className="w-4 h-4 text-[#0064FE]" />
          <span>
            {failedSyncCount > 0
              ? t(
                  `${totalPendingCount} report(s) pending cloud synchronization${cloudConnected ? ' (Firestore / Intake)' : ''}.`,
                  `${totalPendingCount} रिपोर्ट क्लाउड सिंक के लिए लंबित हैं।`
                )
              : t(
                  `${offlineQueueCount} queued offline submission(s) ready to sync${cloudConnected ? ' to Firestore' : ''}.`,
                  `${offlineQueueCount} ऑफ़लाइन रिपोर्ट सिंक के लिए तैयार हैं।`
                )}
          </span>
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleSyncAll()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#0064FE] text-white font-semibold cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3 h-3 ${syncing ? 'animate-spin' : ''}`} />
            <span>{t('Sync Now', 'अभी सिंक करें')}</span>
          </button>
        </>
      )}
    </div>
  );
}

interface RoleRouteGuardProps {
  requiredRoles: UserRole[];
  portalTitle: string;
  children: React.ReactNode;
}

export function RoleRouteGuard({
  requiredRoles,
  portalTitle,
  children,
}: RoleRouteGuardProps) {
  const { t } = useLanguage();
  const { session, signInWithGoogle, logout, signingIn, authError } = useAuth();

  if (!session.authReady) {
    return (
      <div className="max-w-[680px] mx-auto px-4 py-16 text-center text-sm text-slate-500 dark:text-slate-300">
        {t('Verifying secure authentication session...', 'सुरक्षित सत्र की जांच हो रही है...')}
      </div>
    );
  }

  if (!session.isAuthenticated) {
    return (
      <div className="max-w-[640px] mx-auto px-4 sm:px-6 py-14">
        <div className="bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73] border-t-4 border-t-[#0064FE] rounded-2xl p-6 sm:p-8 space-y-5 shadow-sm">
          <div className="flex items-start gap-3.5">
            <span className="w-11 h-11 rounded-xl bg-[#0064FE] text-white flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-[#0064FE] dark:text-[#60A5FA]">
                {t('Role-Protected Route', 'भूमिका-संरक्षित मार्ग')}
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#011C4A] dark:text-white">
                {portalTitle} — {t('Authorized Sign-In Required', 'अधिकृत लॉगिन आवश्यक')}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {t(
                  'Operations triage, field clearance, and verified hazard resolution are strictly restricted to authenticated staff accounts.',
                  'संचालन जांच, फ़ील्ड क्लियरेंस और सत्यापन केवल अधिकृत लॉगिन खातों के लिए सुरक्षित हैं।'
                )}
              </p>
            </div>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-[#FF6500]/10 border border-[#FF6500]/40 text-xs text-[#FF6500] dark:text-orange-300 font-medium">
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={signInWithGoogle}
            disabled={signingIn}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] rounded-xl bg-[#0064FE] hover:bg-[#0052D4] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            <LogIn className="w-4 h-4" />
            <span>
              {signingIn
                ? t('Opening Google Sign-In...', 'Google साइन-इन खुल रहा है...')
                : t('Sign in with Google', 'Google से साइन इन करें')}
            </span>
          </button>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t(
              `Primary Operations Admin access is provisioned for verified admin (${BOOTSTRAP_ADMIN_EMAIL}) and staff UIDs assigned in Firestore.`,
              `मुख्य व्यवस्थापक पहुँच सत्यापित एडमिन (${BOOTSTRAP_ADMIN_EMAIL}) और अधिकृत स्टाफ खातों के लिए है।`
            )}
          </p>
        </div>
      </div>
    );
  }

  const hasAccess = requiredRoles.includes(session.role);
  if (!hasAccess) {
    return (
      <div className="max-w-[680px] mx-auto px-4 sm:px-6 py-14">
        <div className="bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73] border-t-4 border-t-[#FF6500] rounded-2xl p-6 sm:p-8 space-y-5 shadow-sm">
          <div className="flex items-start gap-3.5">
            <span className="w-11 h-11 rounded-xl bg-[#FF6500] text-white flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-[#FF6500] dark:text-[#FF9C00]">
                {t('Role Guard Active', 'रोल गार्ड सक्रिय')}
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#011C4A] dark:text-white">
                {portalTitle} — {t('Insufficient Role Permissions', 'पर्याप्त अनुमति नहीं है')}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {t('Signed in as', 'वर्तमान खाता')}:{' '}
                <strong className="text-[#011C4A] dark:text-white">{session.email}</strong> (
                {t('Current Role', 'वर्तमान भूमिका')}:{' '}
                <span className="font-mono font-bold uppercase">{session.role}</span>)
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F3F6FB] dark:bg-[#041029] border border-slate-200 dark:border-[#1E3A73] space-y-1.5 text-xs">
            <div className="font-bold text-[#011C4A] dark:text-white inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#0064FE]" />
              <span>{t('Your Firebase User UID (for Admin role assignment)', 'आपका Firebase User UID')}</span>
            </div>
            <div className="font-mono select-all text-slate-700 dark:text-slate-200 break-all">
              {session.uid}
            </div>
            <p className="text-slate-500 dark:text-slate-400">
              {t(
                `Ask the Operations Admin (${BOOTSTRAP_ADMIN_EMAIL}) to assign you as Field Team, Verifier, or Admin in the Operations RBAC panel.`,
                `एडमिन (${BOOTSTRAP_ADMIN_EMAIL}) से इस UID को फ़ील्ड टीम या वेरिफायर भूमिका देने को कहें।`
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={logout}
            className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-[#1E3A73] text-[#011C4A] dark:text-white hover:bg-[#F3F6FB] dark:hover:bg-[#0B1F48] cursor-pointer"
          >
            {t('Sign out / Switch Google Account', 'साइन आउट करें / खाता बदलें')}
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
