import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BellRing,
  Camera,
  CheckCheck,
  CheckCircle2,
  Clock,
  MapPin,
  Send,
  ShieldAlert,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react';
import { HAZARD_CATEGORIES } from '../data/bhilaiSeedData';
import { useRouter } from '../router/RouterContext';
import { useLanguage } from '../services/languageContext';
import { useReports } from '../services/reportContext';
import { LocalAreaNotification, NotificationKind } from '../types/hazard';
import { CategoryIcon, formatIstTimestamp } from './StatusText';

type AlertTab = 'all' | 'warnings' | 'eta' | 'solved';

function getNotificationTheme(kind: NotificationKind) {
  switch (kind) {
    case 'hazard_reported':
      return {
        topBar: 'border-t-[#FF6500]',
        headerBg:
          'bg-gradient-to-r from-orange-50/90 to-white dark:from-[#281306]/85 dark:to-[#071636]',
        badgeText: 'text-[#FF6500] dark:text-[#FF9C00]',
        label: 'Danger Alert — Stay Away',
        Icon: AlertTriangle,
      };
    case 'crew_eta_update':
      return {
        topBar: 'border-t-[#0064FE]',
        headerBg:
          'bg-gradient-to-r from-blue-50/90 to-white dark:from-[#0A2252]/85 dark:to-[#071636]',
        badgeText: 'text-[#0064FE] dark:text-[#60A5FA]',
        label: 'Crew Category & ETA Update',
        Icon: Clock,
      };
    case 'field_cleared':
      return {
        topBar: 'border-t-[#FF9C00]',
        headerBg:
          'bg-gradient-to-r from-amber-50/90 to-white dark:from-[#261906]/80 dark:to-[#071636]',
        badgeText: 'text-[#D97706] dark:text-[#FF9C00]',
        label: 'Repair Done — Final Check',
        Icon: Wrench,
      };
    case 'problem_solved':
      return {
        topBar: 'border-t-emerald-500',
        headerBg:
          'bg-gradient-to-r from-emerald-50/90 to-white dark:from-emerald-950/45 dark:to-[#071636]',
        badgeText: 'text-emerald-700 dark:text-emerald-400',
        label: 'Problem Solved — Verified Safe',
        Icon: ShieldCheck,
      };
  }
}

export function AreaAlertDrawer() {
  const { navigate } = useRouter();
  const { t } = useLanguage();
  const {
    notifications,
    unreadCount,
    selectedAlertArea,
    setSelectedAlertArea,
    areaSubscription,
    updateAreaSubscription,
    isAlertBoxOpen,
    closeAlertBox,
    markNotificationRead,
    markAllNotificationsRead,
  } = useReports();

  const [activeTab, setActiveTab] = useState<AlertTab>('all');
  const [pushStatusMsg, setPushStatusMsg] = useState<string | null>(null);

  const availableCities = useMemo(() => {
    const set = new Set<string>();
    notifications.forEach((n) => {
      if (n.city.trim()) set.add(n.city.trim());
    });
    return Array.from(set).sort();
  }, [notifications]);

  const filteredNotifications = useMemo(() => {
    return notifications.filter((n) => {
      if (
        selectedAlertArea !== 'all' &&
        n.city.trim().toLowerCase() !== selectedAlertArea.trim().toLowerCase()
      ) {
        return false;
      }
      if (activeTab === 'warnings') return n.kind === 'hazard_reported';
      if (activeTab === 'eta') return n.kind === 'crew_eta_update';
      if (activeTab === 'solved') {
        return n.kind === 'problem_solved' || n.kind === 'field_cleared';
      }
      return true;
    });
  }, [notifications, selectedAlertArea, activeTab]);

  if (!isAlertBoxOpen) return null;

  const handleEnableBrowserAlerts = async () => {
    const targetCity = selectedAlertArea === 'all' ? 'Bhilai' : selectedAlertArea;
    if (typeof window === 'undefined' || !('Notification' in window)) {
      await updateAreaSubscription({
        ...areaSubscription,
        city: targetCity,
        webPushEnabled: true,
      });
      setPushStatusMsg(
        t(
          `Subscribed in-app alerts for ${targetCity}.`,
          `${targetCity} के लिए इन-ऐप अलर्ट सक्रिय हैं।`
        )
      );
      return;
    }

    const permission =
      Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();

    if (permission === 'granted') {
      await updateAreaSubscription({
        ...areaSubscription,
        city: targetCity,
        webPushEnabled: true,
      });
      setPushStatusMsg(
        t(
          `Real browser push alerts enabled for ${targetCity}!`,
          `${targetCity} के लिए लाइव ब्राउज़र पुश अलर्ट चालू हो गए हैं!`
        )
      );
    } else {
      await updateAreaSubscription({
        ...areaSubscription,
        city: targetCity,
        webPushEnabled: false,
      });
      setPushStatusMsg(
        t(
          'Browser push permission blocked. In-app & Telegram alerts remain active.',
          'ब्राउज़र पुश अनुमति अस्वीकृत; इन-ऐप और टेलीग्राम अलर्ट चालू रहेंगे।'
        )
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#011C4A]/45 dark:bg-black/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Local Area Hazard Alerts and Proof Notification Box"
    >
      <div
        className="fixed inset-0"
        onClick={closeAlertBox}
        aria-hidden="true"
      />

      <aside className="relative z-10 w-full max-w-xl h-full bg-[#F3F6FB] dark:bg-[#020B1E] border-l border-slate-200 dark:border-[#1E3A73] shadow-2xl flex flex-col">
        {/* Drawer Header */}
        <div className="p-4 sm:p-5 bg-white dark:bg-[#04122E] border-b border-slate-200 dark:border-[#1E3A73] space-y-3 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FF6500] to-[#FF9C00] text-white flex items-center justify-center shrink-0 shadow-xs">
                <Bell className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#011C4A] dark:text-white leading-tight">
                  {t('Local Area Alert & Proof Box', 'स्थानीय क्षेत्र अलर्ट और प्रमाण बॉक्स')}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {t(
                    'Live neighborhood hazard alerts with photos, solver ETA, and solved verification proofs.',
                    'मोहल्ले के खतरों की लाइव फ़ोटो, टीम का अनुमानित समय (ETA) और समाधान प्रमाण।'
                  )}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={closeAlertBox}
              aria-label="Close alert box"
              className="w-9 h-9 rounded-lg border border-slate-200 dark:border-[#1E3A73] bg-[#F3F6FB] dark:bg-[#071636] text-[#011C4A] dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-[#0D2558] inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Local Area Subscription & Push Delivery Box */}
          <div className="p-3 rounded-xl bg-[#F3F6FB] dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="alert-area-select"
                  className="text-xs font-semibold text-[#011C4A] dark:text-slate-200 inline-flex items-center gap-1"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#0064FE] dark:text-[#60A5FA]" />
                  <span>{t('Area Filter:', 'क्षेत्र चुनें:')}</span>
                </label>
                <select
                  id="alert-area-select"
                  value={selectedAlertArea}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedAlertArea(val);
                    if (val !== 'all') {
                      void updateAreaSubscription({ ...areaSubscription, city: val });
                    }
                  }}
                  className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-[#1E3A73] bg-white dark:bg-[#041029] text-xs font-semibold text-[#011C4A] dark:text-white"
                >
                  <option value="all">
                    {t(`All Cities (${notifications.length})`, `सभी शहर (${notifications.length})`)}
                  </option>
                  {availableCities.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleEnableBrowserAlerts}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  areaSubscription.webPushEnabled
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#0064FE] hover:bg-[#0052D4] text-white'
                }`}
              >
                <BellRing className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {areaSubscription.webPushEnabled
                    ? t(`Subscribed: ${areaSubscription.city}`, `सब्सक्राइब्ड: ${areaSubscription.city}`)
                    : t('Enable Push Alerts', 'पुश अलर्ट चालू करें')}
                </span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1">
                <Send className="w-3 h-3 text-[#0064FE]" aria-hidden="true" />
                {t(
                  'Telegram & Web Push relay triggers automatically on new local alerts.',
                  'नए अलर्ट पर टेलीग्राम और ब्राउज़र पुश सूचना अपने-आप भेजी जाती है।'
                )}
              </span>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  className="inline-flex items-center gap-1 font-semibold text-[#0064FE] dark:text-[#60A5FA] hover:underline cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t(`Mark all read (${unreadCount})`, `सभी पढ़ा हुआ करें (${unreadCount})`)}</span>
                </button>
              )}
            </div>

            {pushStatusMsg && (
              <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                {pushStatusMsg}
              </div>
            )}
          </div>

          {/* Category Filter Tabs */}
          <div
            role="tablist"
            aria-label="Filter local area alerts"
            className="grid grid-cols-4 gap-1 p-1 bg-[#F3F6FB] dark:bg-[#020B1E] border border-slate-200 dark:border-[#1E3A73] rounded-xl"
          >
            {(
              [
                ['all', t('All', 'सभी')],
                ['warnings', t('Danger', 'खतरा')],
                ['eta', t('Crew ETA', 'टीम ETA')],
                ['solved', t('Solved', 'समाधान')],
              ] as const
            ).map(([tabKey, tabLabel]) => (
              <button
                key={tabKey}
                type="button"
                role="tab"
                aria-selected={activeTab === tabKey}
                onClick={() => setActiveTab(tabKey)}
                className={`py-1.5 px-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === tabKey
                    ? 'bg-[#011C4A] dark:bg-[#0064FE] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#011C4A] dark:hover:text-white'
                }`}
              >
                {tabLabel}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Notification Cards */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {filteredNotifications.length === 0 ? (
            <div className="bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 rounded-2xl p-8 text-center space-y-2">
              <Bell className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
              <div className="text-sm font-bold text-[#011C4A] dark:text-white">
                {t('No alerts in this filter', 'इस फ़िल्टर में कोई अलर्ट नहीं है')}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t(
                  'Switch your local area to "All Cities" or submit a new hazard report to see live community alerts.',
                  'लाइव अलर्ट देखने के लिए "सभी शहर" चुनें या नई रिपोर्ट दर्ज करें।'
                )}
              </p>
            </div>
          ) : (
            filteredNotifications.map((notif) => (
              <NotificationAlertCard
                key={notif.id}
                notif={notif}
                onMarkRead={() => markNotificationRead(notif.id)}
                onTrack={() => {
                  markNotificationRead(notif.id);
                  closeAlertBox();
                  navigate('/track', { trackingCode: notif.trackingCode });
                }}
              />
            ))
          )}
        </div>
      </aside>
    </div>
  );
}

function NotificationAlertCard({
  notif,
  onMarkRead,
  onTrack,
}: {
  notif: LocalAreaNotification;
  onMarkRead: () => void;
  onTrack: () => void;
}) {
  const theme = getNotificationTheme(notif.kind);
  const HeaderIcon = theme.Icon;
  const catMeta = HAZARD_CATEGORIES[notif.category];
  const isSolved = notif.kind === 'problem_solved' || notif.kind === 'field_cleared';

  return (
    <article
      className={`bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 ${theme.topBar} rounded-2xl overflow-hidden shadow-xs`}
    >
      {/* Alert Header */}
      <div
        className={`px-4 py-3 ${theme.headerBg} border-b border-slate-200/80 dark:border-[#1E3A73]/60 flex items-center justify-between gap-2`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <HeaderIcon className={`w-4 h-4 shrink-0 ${theme.badgeText}`} aria-hidden="true" />
          <span className={`text-xs font-bold truncate ${theme.badgeText}`}>
            {theme.label}
          </span>
          {!notif.isRead && (
            <span
              className="w-2 h-2 rounded-full bg-[#FF6500] shrink-0"
              title="Unread alert"
            />
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono text-[11px] font-bold text-[#011C4A] dark:text-slate-200 tabular-nums">
            {notif.trackingCode}
          </span>
        </div>
      </div>

      <div className="p-4 space-y-3.5">
        {/* Title & Location */}
        <div className="space-y-1">
          <h3 className="text-sm sm:text-base font-bold text-[#011C4A] dark:text-white leading-snug">
            {notif.title}
          </h3>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1 font-semibold text-[#011C4A] dark:text-slate-100">
              <CategoryIcon
                category={notif.category}
                className="w-3.5 h-3.5 text-[#0064FE] dark:text-[#60A5FA]"
              />
              {catMeta.label}
            </span>
            {notif.categoryVerifiedBySolver && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#0064FE] dark:text-[#60A5FA] font-semibold">
                  Category verified by solver
                </span>
              </>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Location: {notif.zone}, {notif.city}, {notif.state} — {notif.landmark}
          </p>
        </div>

        {/* ETA + Safety Distance Highlights */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          {notif.estimatedResolutionTime && (
            <div className="p-2.5 rounded-xl bg-blue-50/80 dark:bg-[#0A2252] border border-blue-200/70 dark:border-[#0064FE]/40 flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#0064FE] dark:text-[#60A5FA] shrink-0" />
              <div>
                <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-300">
                  {notif.kind === 'problem_solved'
                    ? 'Resolution Summary'
                    : 'Estimated Solve Time'}
                </div>
                <div className="font-bold text-[#011C4A] dark:text-white tabular-nums">
                  {notif.estimatedResolutionTime}
                </div>
              </div>
            </div>
          )}

          {notif.kind !== 'problem_solved' ? (
            <div className="p-2.5 rounded-xl bg-orange-50/90 dark:bg-[#281306]/70 border border-orange-200/80 dark:border-[#FF6500]/40 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#FF6500] dark:text-[#FF9C00] shrink-0" />
              <div>
                <div className="text-[10px] font-semibold text-[#9A3412] dark:text-orange-200">
                  Local Public Warning
                </div>
                <div className="font-bold text-[#FF6500] dark:text-[#FF9C00]">
                  Stay {notif.safeDistanceMeters}m+ away
                </div>
              </div>
            </div>
          ) : (
            <div className="p-2.5 rounded-xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-500/40 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div>
                <div className="text-[10px] font-semibold text-emerald-800 dark:text-emerald-300">
                  Area Safety Status
                </div>
                <div className="font-bold text-emerald-700 dark:text-emerald-400">
                  Solved &amp; Verified Safe
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Full Detail Message */}
        <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed bg-[#F3F6FB]/80 dark:bg-[#041029] border border-slate-200/80 dark:border-[#1E3A73]/60 rounded-xl p-3">
          {notif.message}
        </p>

        {/* Hazard Image & Proof Image inside Alert Box */}
        {isSolved && (notif.hazardPhoto || notif.proofPhoto) ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {notif.hazardPhoto && (
              <div className="rounded-xl border border-orange-200/80 dark:border-[#FF6500]/40 overflow-hidden bg-[#F3F6FB] dark:bg-[#041029]">
                <div className="px-2.5 py-1 text-[10px] font-bold text-[#FF6500] dark:text-[#FF9C00] border-b border-orange-200/80 dark:border-[#FF6500]/30">
                  Before (Reported Problem)
                </div>
                <img
                  src={notif.hazardPhoto.dataUrl}
                  alt={`Before hazard photo for ${notif.trackingCode}`}
                  referrerPolicy="no-referrer"
                  className="w-full aspect-[16/10] object-cover"
                />
              </div>
            )}
            {notif.proofPhoto && (
              <div className="rounded-xl border border-emerald-200/90 dark:border-emerald-500/40 overflow-hidden bg-[#F3F6FB] dark:bg-[#041029]">
                <div className="px-2.5 py-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 border-b border-emerald-200/80 dark:border-emerald-500/30">
                  After (Problem Solved Proof)
                </div>
                <img
                  src={notif.proofPhoto.dataUrl}
                  alt={`Solved proof photo for ${notif.trackingCode}`}
                  referrerPolicy="no-referrer"
                  className="w-full aspect-[16/10] object-cover"
                />
              </div>
            )}
          </div>
        ) : notif.hazardPhoto ? (
          <div className="rounded-xl border border-orange-200/80 dark:border-[#FF6500]/40 overflow-hidden bg-[#F3F6FB] dark:bg-[#041029]">
            <div className="px-3 py-1.5 text-[11px] font-bold text-[#FF6500] dark:text-[#FF9C00] border-b border-orange-200/80 dark:border-[#FF6500]/30 flex items-center justify-between gap-2">
              <span>Live Citizen Hazard Photo</span>
              <span className="font-normal text-slate-500 dark:text-slate-400 tabular-nums">
                {formatIstTimestamp(notif.hazardPhoto.capturedAt)}
              </span>
            </div>
            <img
              src={notif.hazardPhoto.dataUrl}
              alt={`Hazard photo in ${notif.zone}, ${notif.city}`}
              referrerPolicy="no-referrer"
              className="w-full aspect-[16/9] object-cover"
            />
            {notif.hazardPhoto.caption && (
              <p className="px-3 py-2 text-[11px] text-slate-600 dark:text-slate-300 border-t border-slate-200/70 dark:border-[#1E3A73]/60">
                {notif.hazardPhoto.caption}
              </p>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-[#1E3A73] p-3 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 bg-[#F3F6FB]/50 dark:bg-[#041029]/60">
            <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              No site photo attached yet; location details &amp; distance warning shared
              above.
            </span>
          </div>
        )}

        {/* Footer Actions */}
        <div className="pt-2 border-t border-slate-200/80 dark:border-[#1E3A73]/60 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-500 dark:text-slate-400 tabular-nums">
            {formatIstTimestamp(notif.createdAt)}
          </span>

          <div className="flex items-center gap-2">
            {!notif.isRead && (
              <button
                type="button"
                onClick={onMarkRead}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#1E3A73] text-slate-600 dark:text-slate-300 hover:bg-[#F3F6FB] dark:hover:bg-[#0D2558] font-medium cursor-pointer"
              >
                Mark read
              </button>
            )}
            <button
              type="button"
              onClick={onTrack}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0064FE] hover:bg-[#0052D4] text-white font-semibold cursor-pointer transition-colors"
            >
              <span>Track &amp; Full Proof</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export function AreaAlertToast() {
  const { activeToast, dismissToast, openAlertBox } = useReports();

  if (!activeToast) return null;

  const theme = getNotificationTheme(activeToast.kind);
  const ToastIcon = theme.Icon;
  const thumb = activeToast.proofPhoto ?? activeToast.hazardPhoto;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-40 w-[calc(100vw-2rem)] max-w-sm bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73] border-t-4 rounded-2xl shadow-2xl overflow-hidden transition-transform"
      style={{
        borderTopColor:
          activeToast.kind === 'problem_solved'
            ? '#10b981'
            : activeToast.kind === 'crew_eta_update'
              ? '#0064FE'
              : '#FF6500',
      }}
    >
      <div className="p-3.5 flex items-start gap-3">
        {thumb ? (
          <img
            src={thumb.dataUrl}
            alt="Alert preview"
            referrerPolicy="no-referrer"
            className="w-14 h-14 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-[#1E3A73]"
          />
        ) : (
          <span className="w-10 h-10 rounded-xl bg-[#F3F6FB] dark:bg-[#041029] flex items-center justify-center shrink-0">
            <ToastIcon className={`w-5 h-5 ${theme.badgeText}`} />
          </span>
        )}

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[11px] font-bold truncate ${theme.badgeText}`}>
              {theme.label}
            </span>
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-[#011C4A] dark:hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="text-xs font-bold text-[#011C4A] dark:text-white truncate">
            {activeToast.title}
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-snug">
            {activeToast.estimatedResolutionTime
              ? `ETA: ${activeToast.estimatedResolutionTime} · `
              : ''}
            {activeToast.message}
          </p>
          <div className="pt-1 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const area = activeToast.city;
                dismissToast();
                openAlertBox(area);
              }}
              className="text-[11px] font-bold text-[#0064FE] dark:text-[#60A5FA] hover:underline cursor-pointer"
            >
              Open Alert Box ({activeToast.city}) &rarr;
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
