import { OFFICIAL_LOGO_PATH } from '../data/bhilaiSeedData';
import { useRouter } from '../router/RouterContext';
import { AppRoute } from '../types/hazard';

export function Footer() {
  const { route, navigate } = useRouter();

  const linkClass =
    'text-sm text-slate-600 dark:text-slate-300 hover:text-[#0064FE] dark:hover:text-[#60A5FA] transition-colors text-left cursor-pointer';

  const handleLink = (e: React.MouseEvent, target: AppRoute) => {
    e.preventDefault();
    navigate(target);
  };

  return (
    <footer
      className={`bg-[#F3F6FB] dark:bg-[#04122E] border-t border-slate-200 dark:border-[#1B3A75]/60 transition-colors duration-150 ${
        route === '/admin' ? 'mt-0' : 'mt-16'
      }`}
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5 space-y-4">
            <a
              href="/"
              onClick={(e) => handleLink(e, '/')}
              className="inline-flex items-center gap-2.5"
            >
              <img
                src={OFFICIAL_LOGO_PATH}
                alt="CIRKITSHIELD official logo"
                className="h-10 w-auto object-contain logo-dark-adaptive"
              />
              <span className="font-display text-lg font-bold tracking-[0.04em]">
                <span className="text-[#011C4A] dark:text-white">CIRKIT</span>
                <span className="text-[#0064FE] dark:text-[#3B82F6]">SHIELD</span>
              </span>
            </a>
            <p className="font-display text-sm font-semibold text-[#FF6500] dark:text-[#FF9C00]">
              Detect Early. Alert Instantly. Protect Lives.
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-md">
              Urban electrical hazard reporting and public safety platform built for
              cities and towns across India, initially piloted in Bhilai, Chhattisgarh.
              Helps residents document street-level electrical risks safely without
              exposing personal contact information.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-md">
              Independent civic safety demonstration platform. CIRKITSHIELD is not
              affiliated with or integrated into any government department or state
              electricity distribution utility.
            </p>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-sm font-semibold text-[#011C4A] dark:text-white">
              Citizen Portal
            </h3>
            <ul className="space-y-2.5">
              <li>
                <a href="/" onClick={(e) => handleLink(e, '/')} className={linkClass}>
                  Home
                </a>
              </li>
              <li>
                <a
                  href="/report"
                  onClick={(e) => handleLink(e, '/report')}
                  className={linkClass}
                >
                  Report a Hazard
                </a>
              </li>
              <li>
                <a
                  href="/map"
                  onClick={(e) => handleLink(e, '/map')}
                  className={linkClass}
                >
                  Public Hazard Map
                </a>
              </li>
              <li>
                <a
                  href="/track"
                  onClick={(e) => handleLink(e, '/track')}
                  className={linkClass}
                >
                  Track a Report
                </a>
              </li>
              <li>
                <a
                  href="/safety"
                  onClick={(e) => handleLink(e, '/safety')}
                  className={linkClass}
                >
                  Safety Guidelines
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h3 className="text-sm font-semibold text-[#011C4A] dark:text-white">
              Operations &amp; Governance
            </h3>
            <ul className="space-y-2.5">
              <li>
                <a
                  href="/about"
                  onClick={(e) => handleLink(e, '/about')}
                  className={linkClass}
                >
                  About CIRKITSHIELD
                </a>
              </li>
              <li>
                <a
                  href="/admin"
                  onClick={(e) => handleLink(e, '/admin')}
                  className={linkClass}
                >
                  Admin Dashboard (Demo)
                </a>
              </li>
              <li>
                <a
                  href="/team"
                  onClick={(e) => handleLink(e, '/team')}
                  className={linkClass}
                >
                  Field Team Dashboard (Demo)
                </a>
              </li>
            </ul>
            <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              In immediate life-threatening emergencies, keep clear of the area and
              contact national emergency services on{' '}
              <span className="font-mono font-semibold text-[#011C4A] dark:text-white">
                112
              </span>
              .
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>
            CIRKITSHIELD · Pan-India Civic Safety Demo (Pilot: Bhilai, Chhattisgarh)
          </span>
          <span>
            No automated tool can confirm whether a wire is electrically live or safe.
          </span>
        </div>
      </div>
    </footer>
  );
}
