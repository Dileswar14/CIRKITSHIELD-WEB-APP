import { useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Lock,
  MessageSquare,
  QrCode,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react';
import { QrAssetModal } from '../components/QrAssetModal';
import { OFFICIAL_LOGO_PATH } from '../data/bhilaiSeedData';
import { useRouter } from '../router/RouterContext';
import { useLanguage } from '../services/languageContext';

export function AboutPage() {
  const { navigate } = useRouter();
  const { t } = useLanguage();
  const [qrOpen, setQrOpen] = useState(false);
  const [openDataPreview, setOpenDataPreview] = useState<string | null>(null);
  const [waTestResult, setWaTestResult] = useState<string | null>(null);
  const [copiedEndpoint, setCopiedEndpoint] = useState(false);

  const openDataUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/public/hazards`
      : '/api/public/hazards';

  const handleLoadOpenData = async () => {
    try {
      const resp = await fetch('/api/public/hazards');
      const json = await resp.json();
      setOpenDataPreview(JSON.stringify(json, null, 2).slice(0, 1400));
    } catch {
      setOpenDataPreview('Could not reach /api/public/hazards endpoint.');
    }
  };

  const handleSimulateWhatsApp = async () => {
    try {
      const resp = await fetch('/api/whatsapp/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          From: 'whatsapp:+919826000112',
          Body: 'Waterlogging around feeder pillar near Civic Centre Sector 1 Bhilai',
          City: 'Bhilai',
          Zone: 'Civic Centre & Sector 1',
        }),
      });
      const data = await resp.json();
      setWaTestResult(
        `Intake Queued: ${data.intake?.intakeId || 'WA-TEST'} -> Auto-detected "${data.intake?.detectedCategory}" (${data.intake?.status})`
      );
    } catch {
      setWaTestResult('WhatsApp webhook preview offline.');
    }
  };

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-10 space-y-10">
      {/* Header Lockup */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-6 pb-8 border-b border-slate-200 dark:border-[#1B3A75]/60">
        <div className="w-20 h-20 rounded-xl bg-[#F3F6FB] dark:bg-[#0A1E46] border border-slate-200 dark:border-[#1E3A73] flex items-center justify-center p-2.5 shrink-0">
          <img
            src={OFFICIAL_LOGO_PATH}
            alt="CIRKITSHIELD official logo"
            className="w-full h-full object-contain logo-dark-adaptive"
          />
        </div>
        <div className="space-y-2">
          <div className="font-display text-xs font-semibold tracking-[0.04em]">
            <span className="text-[#011C4A] dark:text-white">CIRKIT</span>
            <span className="text-[#0064FE] dark:text-[#3B82F6]">SHIELD</span>
            <span className="text-slate-500 dark:text-slate-400 font-sans font-medium">
              {' '}
              · All-India Public Safety Platform (Pilot: Bhilai, Chhattisgarh)
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-[#011C4A] dark:text-white">
            Detect Early.{' '}
            <span className="text-[#0064FE] dark:text-[#3B82F6]">Alert Instantly.</span>{' '}
            <span className="text-[#FF6500] dark:text-[#FF9C00]">Protect Lives.</span>
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
            {t(
              'Initially designed in Bhilai, Chhattisgarh and expanded for citizens across all Indian states and union territories—giving residents a structured, privacy-preserving way to report visible electrical hazards using PIN codes, GPS, QR stickers, or voice input.',
              'भिलाई, छत्तीसगढ़ से शुरू होकर पूरे भारत के नागरिकों के लिए डिज़ाइन किया गया—पिन कोड, GPS, QR स्टिकर या हिंदी वॉइस इनपुट के ज़रिए सुरक्षित रूप से बिजली के खतरों की रिपोर्ट करें।'
            )}
          </p>
        </div>
      </div>

      {/* Core Governance Principles */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-gradient-to-br from-blue-50/75 to-white dark:from-[#0A2252]/80 dark:to-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 border-t-[#0064FE] rounded-2xl p-6 space-y-3 hover:shadow-md transition-all">
          <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0064FE] to-[#011C4A] text-white flex items-center justify-center shadow-xs">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </span>
          <h2 className="text-lg font-bold text-[#011C4A] dark:text-white">
            Citizen Privacy Protection
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Public hazard maps, tracking pages, and Open Data endpoints never expose
            citizen names, phone numbers, or personal identifiers. Location records
            are intentionally scoped to public street landmarks and sector zones.
          </p>
        </div>

        <div className="bg-gradient-to-br from-emerald-50/75 to-white dark:from-emerald-950/30 dark:to-[#071636] border border-slate-200 dark:border-emerald-500/35 border-t-4 border-t-emerald-500 rounded-2xl p-6 space-y-3 hover:shadow-md transition-all">
          <span className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          </span>
          <h2 className="text-lg font-bold text-[#011C4A] dark:text-white">
            Authorized Verification Gate
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Hazards cannot be auto-closed or marked resolved casually. Field teams
            must complete a 4-point safety and utility-notification checklist first,
            followed by explicit authorized supervisor sign-off via Firebase RBAC.
          </p>
        </div>

        <div className="bg-gradient-to-br from-orange-50/75 to-white dark:from-[#261206]/65 dark:to-[#071636] border border-slate-200 dark:border-[#FF6500]/40 border-t-4 border-t-[#FF6500] rounded-2xl p-6 space-y-3 hover:shadow-md transition-all">
          <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FF9C00] to-[#FF6500] text-white flex items-center justify-center shadow-xs">
            <TriangleAlert className="w-5 h-5" aria-hidden="true" />
          </span>
          <h2 className="text-lg font-bold text-[#011C4A] dark:text-white">
            Strict Live-Wire &amp; AI Boundary
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Server-side Gemini AI assists only with photo category suggestions,
            blur detection, and safety tips. CIRKITSHIELD never claims software or AI
            can determine whether a wire is electrically live or dead.
          </p>
        </div>

        <div className="bg-gradient-to-br from-amber-50/70 to-white dark:from-[#221906]/55 dark:to-[#071636] border border-slate-200 dark:border-[#FF9C00]/40 border-t-4 border-t-[#FF9C00] rounded-2xl p-6 space-y-3 hover:shadow-md transition-all">
          <span className="w-10 h-10 rounded-xl bg-[#FF9C00] text-[#011C4A] flex items-center justify-center shadow-xs">
            <QrCode className="w-5 h-5" aria-hidden="true" />
          </span>
          <h2 className="text-lg font-bold text-[#011C4A] dark:text-white">
            Pole &amp; Transformer QR Stickers
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Generate printable asset QR stickers that encode pole ID, city, and zone
            into the reporting link so repeat-fault poles are detected immediately.
          </p>
          <button
            type="button"
            onClick={() => setQrOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#011C4A] dark:bg-[#0064FE] text-white text-xs font-semibold cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Open QR Sticker Generator</span>
          </button>
        </div>
      </div>

      {/* Public Open-Data API + WhatsApp Bot Intake Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 border-t-[#0064FE] rounded-2xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#0064FE] dark:text-[#60A5FA] text-xs font-bold uppercase tracking-wider">
            <Database className="w-4 h-4" />
            <span>Public Open-Data API (CC-BY-4.0 · PII-Free)</span>
          </div>
          <h2 className="text-base font-bold text-[#011C4A] dark:text-white">
            Read-Only Civic Research Endpoint
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Researchers, urban planners, and NGOs can fetch anonymized hazard telemetry
            directly as JSON without citizen names or contact details:
          </p>
          <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[#F3F6FB] dark:bg-[#041029] border border-slate-200 dark:border-[#1E3A73] font-mono text-[11px] text-[#011C4A] dark:text-blue-200">
            <span className="truncate flex-1">GET {openDataUrl}</span>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(openDataUrl);
                setCopiedEndpoint(true);
                window.setTimeout(() => setCopiedEndpoint(false), 2000);
              }}
              className="px-2 py-1 rounded bg-white dark:bg-[#0A1E46] border border-slate-200 dark:border-[#1E3A73] inline-flex items-center gap-1 cursor-pointer"
            >
              {copiedEndpoint ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
              <span>{copiedEndpoint ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={handleLoadOpenData}
            className="px-3.5 py-2 rounded-lg bg-[#0064FE] hover:bg-[#0052D4] text-white text-xs font-semibold cursor-pointer"
          >
            Preview Live JSON Payload
          </button>
          {openDataPreview && (
            <pre className="p-3 rounded-xl bg-[#020B1E] text-emerald-300 text-[10px] font-mono overflow-x-auto max-h-48">
              {openDataPreview}
            </pre>
          )}
        </div>

        <div className="bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 border-t-emerald-500 rounded-2xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 text-xs font-bold uppercase tracking-wider">
            <MessageSquare className="w-4 h-4" />
            <span>Low-Bandwidth WhatsApp Bot Intake</span>
          </div>
          <h2 className="text-base font-bold text-[#011C4A] dark:text-white">
            Webhook: POST /api/whatsapp/webhook
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Compatible with Twilio / Meta Cloud API webhooks so citizens without
            smartphones or web data can message street hazards; phone numbers are
            one-way SHA-256 hashed before storage.
          </p>
          <button
            type="button"
            onClick={handleSimulateWhatsApp}
            className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
          >
            Test WhatsApp Webhook Intake
          </button>
          {waTestResult && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-700/40 text-xs font-medium text-emerald-900 dark:text-emerald-200">
              {waTestResult}
            </div>
          )}
        </div>
      </div>

      {/* Independence Statement */}
      <div className="bg-[#F3F6FB] dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 border-t-[#0064FE] rounded-2xl p-6 space-y-3">
        <h2 className="text-base font-bold text-[#011C4A] dark:text-white">
          Platform Independence &amp; Real-Time Cloud Sync
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          CIRKITSHIELD is an independent civic technology platform tailored for
          Bhilai, Chhattisgarh and scalable across India. Reports, area alerts, and
          RBAC roles sync in real time via Firebase Firestore and Firebase Auth, with
          offline PWA support for field teams.
        </p>
        <div className="pt-2 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => navigate('/report')}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0064FE] hover:bg-[#0052D4] rounded-lg transition-colors cursor-pointer"
          >
            Report a Hazard
          </button>
          <button
            type="button"
            onClick={() => navigate('/admin')}
            className="px-5 py-2.5 text-sm font-semibold text-[#011C4A] dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
          >
            Open Operations Console
          </button>
        </div>
      </div>

      <QrAssetModal isOpen={qrOpen} onClose={() => setQrOpen(false)} />
    </div>
  );
}
