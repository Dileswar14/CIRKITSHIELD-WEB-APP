import { AlertTriangle, PhoneCall, ShieldAlert } from 'lucide-react';
import { CategoryIcon } from '../components/StatusText';
import { HAZARD_CATEGORIES } from '../data/bhilaiSeedData';
import { useRouter } from '../router/RouterContext';
import { useLanguage } from '../services/languageContext';
import { HazardCategory } from '../types/hazard';

const CATEGORIES: HazardCategory[] = [
  'broken_wire',
  'transformer_fault',
  'waterlogging_electrical',
  'exposed_sparking_cable',
  'damaged_pole',
];

export function SafetyPage() {
  const { navigate } = useRouter();
  const { lang, setLang } = useLanguage();

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-semibold text-[#FF6500] dark:text-orange-400">
            Public Safety Guidelines · जन सुरक्षा मार्गदर्शिका
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-[#011C4A] dark:text-white">
            {lang === 'en'
              ? 'Urban Electrical Safety Guidelines'
              : 'शहरी विद्युत सुरक्षा दिशा-निर्देश'}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
            {lang === 'en'
              ? 'Essential precautions for residents across India when encountering damaged power infrastructure, monsoon waterlogging, or exposed cables.'
              : 'क्षतिग्रस्त बिजली उपकरण, बारिश के जलभराव या खुले तार दिखने पर नागरिकों के लिए आवश्यक सावधानियां।'}
          </p>
        </div>

        <div
          role="group"
          aria-label="Safety guidelines language"
          className="inline-flex items-center p-1 bg-[#F3F6FB] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg self-start"
        >
          <button
            type="button"
            onClick={() => setLang('en')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              lang === 'en'
                ? 'bg-white dark:bg-slate-900 text-[#011C4A] dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-[#011C4A] dark:hover:text-white'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => setLang('hi')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer font-hindi ${
              lang === 'hi'
                ? 'bg-white dark:bg-slate-900 text-[#011C4A] dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-[#011C4A] dark:hover:text-white'
            }`}
          >
            हिन्दी
          </button>
        </div>
      </div>

      {/* Critical Rule Card */}
      <div className="p-6 sm:p-7 rounded-2xl bg-gradient-to-br from-[#011C4A] via-[#07245C] to-[#0045B5] border border-[#0064FE]/40 text-white space-y-3 shadow-md">
        <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FF9C00]">
          <ShieldAlert className="w-4 h-4" aria-hidden="true" />
          <span>
            {lang === 'en'
              ? 'Critical Safety Rule'
              : 'सबसे महत्वपूर्ण सुरक्षा नियम'}
          </span>
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-white">
          {lang === 'en'
            ? 'No camera, visual check, or AI tool can tell if a wire is electrically live or safe.'
            : 'कोई भी कैमरा, जांच या AI प्रणाली यह नहीं बता सकती कि गिरा हुआ तार करंट मुक्त है या सुरक्षित।'}
        </h2>
        <p className="text-sm text-blue-100 leading-relaxed max-w-3xl">
          {lang === 'en'
            ? 'Even if a cable is silent, not sparking, or resting motionless on dry pavement, it may still carry high voltage or re-energize without warning. Always treat every damaged conductor as live and keep at least 10 meters away.'
            : 'भले ही तार शांत हो, चिंगारी न निकल रही हो या सूखी सड़क पर पड़ा हो, उसमें उच्च वोल्टेज हो सकता है। किसी भी क्षतिग्रस्त तार को हमेशा करंट युक्त मानें और कम से कम 10 मीटर दूर रहें।'}
        </p>
      </div>

      {/* Category-by-Category Rules */}
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-[#011C4A] dark:text-white">
          {lang === 'en'
            ? 'Hazard-Specific Precautions'
            : 'जोखिम के अनुसार सुरक्षा सावधानियां'}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {CATEGORIES.map((catId) => {
            const cat = HAZARD_CATEGORIES[catId];
            const accentMap: Record<
              HazardCategory,
              { border: string; iconBg: string; distance: string }
            > = {
              broken_wire: {
                border: 'border-t-4 border-t-[#FF6500]',
                iconBg: 'bg-gradient-to-br from-[#FF9C00] to-[#FF6500] text-white',
                distance: 'text-[#FF6500] dark:text-[#FF9C00]',
              },
              transformer_fault: {
                border: 'border-t-4 border-t-[#FF9C00]',
                iconBg: 'bg-gradient-to-br from-[#FF9C00] to-[#FF6500] text-white',
                distance: 'text-[#D97706] dark:text-[#FF9C00]',
              },
              waterlogging_electrical: {
                border: 'border-t-4 border-t-[#0064FE]',
                iconBg: 'bg-gradient-to-br from-[#0064FE] to-[#011C4A] text-white',
                distance: 'text-[#0064FE] dark:text-[#60A5FA]',
              },
              exposed_sparking_cable: {
                border: 'border-t-4 border-t-[#FF6500]',
                iconBg: 'bg-gradient-to-br from-[#FF6500] to-[#FF9C00] text-white',
                distance: 'text-[#FF6500] dark:text-[#FF9C00]',
              },
              damaged_pole: {
                border: 'border-t-4 border-t-[#011C4A] dark:border-t-[#3B82F6]',
                iconBg: 'bg-gradient-to-br from-[#011C4A] to-[#0064FE] text-white',
                distance: 'text-[#011C4A] dark:text-[#93C5FD]',
              },
            };
            const accent = accentMap[catId];

            return (
              <div
                key={catId}
                className={`bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 ${accent.border} rounded-2xl p-6 space-y-3 hover:shadow-md transition-all`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-3 text-base font-bold text-[#011C4A] dark:text-white">
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${accent.iconBg}`}
                    >
                      <CategoryIcon category={catId} className="w-5 h-5" />
                    </span>
                    <span className={lang === 'hi' ? 'font-hindi' : ''}>
                      {lang === 'en' ? cat.label : cat.labelHi}
                    </span>
                  </div>
                  <span
                    className={`text-xs font-display font-bold tabular-nums whitespace-nowrap ${accent.distance}`}
                  >
                    Keep {cat.safeDistanceMeters}m+ Clear
                  </span>
                </div>

                <p
                  className={`text-sm text-slate-600 dark:text-slate-300 leading-relaxed ${
                    lang === 'hi' ? 'font-hindi' : ''
                  }`}
                >
                  {lang === 'en' ? cat.immediateAdvice : cat.immediateAdviceHi}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Do's and Don'ts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-gradient-to-b from-emerald-50/75 to-white dark:from-emerald-950/30 dark:to-[#071636] border border-emerald-200 dark:border-emerald-500/35 border-t-4 border-t-emerald-500 rounded-2xl p-6 space-y-4">
          <h3 className="text-base font-bold text-emerald-800 dark:text-emerald-300">
            {lang === 'en' ? 'DO — Safe Citizen Actions' : 'क्या करें — सुरक्षित कदम'}
          </h3>
          <ul className="space-y-3 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <span>
                {lang === 'en'
                  ? 'Warn nearby walkers, kids, and riders while standing far back.'
                  : 'सुरक्षित दूरी से आसपास के पैदल यात्रियों, बच्चों और वाहन चालकों को सचेत करें।'}
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <span>
                {lang === 'en'
                  ? 'Note the city, street name, or landmark and snap a zoomed photo from 10m+ away.'
                  : 'रिपोर्ट दर्ज करने से पहले नजदीकी क्षेत्र, सड़क या खंभे का लैंडमार्क नोट करें।'}
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <span>
                {lang === 'en'
                  ? 'Call national emergency number 112 right away if anyone is hurt or a fire starts.'
                  : 'किसी के घायल होने या आग लगने की स्थिति में तुरंत राष्ट्रीय आपातकालीन नंबर 112 पर कॉल करें।'}
              </span>
            </li>
          </ul>
        </div>

        <div className="bg-gradient-to-b from-orange-50/80 to-white dark:from-[#261206]/65 dark:to-[#071636] border border-orange-200 dark:border-[#FF6500]/40 border-t-4 border-t-[#FF6500] rounded-2xl p-6 space-y-4">
          <h3 className="text-base font-bold text-[#FF6500] dark:text-[#FF9C00] inline-flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            <span>
              {lang === 'en'
                ? 'NEVER DO — High-Risk Mistakes'
                : 'क्या न करें — गंभीर जोखिम'}
            </span>
          </h3>
          <ul className="space-y-3 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-[#FF6500] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                !
              </span>
              <span>
                {lang === 'en'
                  ? 'Never touch or move a wire with a stick, plastic pipe, or cloth—high voltage can still shock you.'
                  : 'किसी भी लटकते तार को लकड़ी, प्लास्टिक पाइप या कपड़े से हटाने की कोशिश न करें।'}
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-[#FF6500] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                !
              </span>
              <span>
                {lang === 'en'
                  ? 'Never step or ride through puddles near electric poles, streetlamps, or feeder boxes.'
                  : 'बिजली के खंभों या फीडर बॉक्स के पास जमा बारिश के पानी में कभी न चलें।'}
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-[#FF6500] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                !
              </span>
              <span>
                {lang === 'en'
                  ? 'Never open transformer gates or touch leaning pole support wires.'
                  : 'ट्रांसफार्मर के सुरक्षा घेरे को न खोलें और न ही झुके खंभे के स्टे-वायर को छुएं।'}
              </span>
            </li>
          </ul>
        </div>
      </div>

      {/* Emergency CTA Footer Box */}
      <div className="bg-gradient-to-r from-[#F3F6FB] to-blue-50/70 dark:from-[#071636] dark:to-[#0A2252] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 border-t-[#0064FE] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-xl bg-[#0064FE] text-white flex items-center justify-center shrink-0">
            <PhoneCall className="w-5 h-5" />
          </span>
          <div className="space-y-1 text-sm">
            <div className="font-bold text-[#011C4A] dark:text-white">
              {lang === 'en'
                ? 'Immediate life-safety emergency? Dial 112 first.'
                : 'तत्काल जानलेवा आपात स्थिति में पहले 112 पर कॉल करें।'}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              CIRKITSHIELD is an informational &amp; hazard logging platform and is not
              connected to official emergency dispatchers or electricity boards.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/report')}
          className="px-5 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-[#0064FE] hover:bg-[#0052D4] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Report a Hazard
        </button>
      </div>
    </div>
  );
}
