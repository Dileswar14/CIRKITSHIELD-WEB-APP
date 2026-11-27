import { useState } from 'react';
import { Camera, CheckCircle2, Clock, Columns2, SlidersHorizontal } from 'lucide-react';
import { formatIstTimestamp } from './StatusText';
import { EvidencePhoto, ReportStatus } from '../types/hazard';

interface BeforeAfterGalleryProps {
  beforePhoto?: EvidencePhoto;
  afterPhoto?: EvidencePhoto;
  status: ReportStatus;
  compact?: boolean;
}

export function BeforeAfterGallery({
  beforePhoto,
  afterPhoto,
  status,
  compact = false,
}: BeforeAfterGalleryProps) {
  const [compareMode, setCompareMode] = useState<'side_by_side' | 'slider'>('side_by_side');
  const [sliderPct, setSliderPct] = useState(50);

  if (!beforePhoto && !afterPhoto) {
    return (
      <div className="p-4 rounded-xl bg-[#F3F6FB] dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2.5">
        <Camera className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" aria-hidden="true" />
        <span>
          No site photos attached yet for this report. Citizens can attach a Before
          photo when reporting, and field teams upload an After photo upon completion.
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h3 className="text-sm font-semibold text-[#011C4A] dark:text-slate-100">
            Visual Verification: Before &amp; After Photos
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {beforePhoto && afterPhoto
              ? 'Compare citizen-reported condition against the field team resolution photo.'
              : beforePhoto
                ? 'Citizen Before photo logged. After photo will appear once resolved by the field team.'
                : 'Field team resolution photo attached.'}
          </p>
        </div>

        {!compact && beforePhoto && afterPhoto && (
          <div className="inline-flex items-center p-1 bg-[#F3F6FB] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
            <button
              type="button"
              onClick={() => setCompareMode('side_by_side')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                compareMode === 'side_by_side'
                  ? 'bg-white dark:bg-slate-900 text-[#011C4A] dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#011C4A] dark:hover:text-slate-100'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Side by Side</span>
            </button>
            <button
              type="button"
              onClick={() => setCompareMode('slider')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                compareMode === 'slider'
                  ? 'bg-white dark:bg-slate-900 text-[#011C4A] dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#011C4A] dark:hover:text-slate-100'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Compare Slider</span>
            </button>
          </div>
        )}
      </div>

      {compareMode === 'slider' && beforePhoto && afterPhoto && !compact ? (
        <div className="space-y-3">
          <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 select-none">
            {/* After photo base */}
            <img
              src={afterPhoto.dataUrl}
              alt="After repair photo"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            {/* Before photo clipped by slider */}
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - sliderPct}% 0 0)` }}
            >
              <img
                src={beforePhoto.dataUrl}
                alt="Before hazard photo"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            {/* Divider line */}
            <div
              className="absolute inset-y-0 w-0.5 bg-white shadow"
              style={{ left: `${sliderPct}%` }}
            />

            <div className="absolute top-3 left-3 bg-[#011C4A]/90 text-white text-[11px] font-semibold px-2.5 py-1 rounded">
              Before (Hazard)
            </div>
            <div className="absolute top-3 right-3 bg-emerald-700/90 text-white text-[11px] font-semibold px-2.5 py-1 rounded">
              After (Solved)
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-[#011C4A] dark:text-slate-200">Before</span>
            <input
              type="range"
              min={5}
              max={95}
              value={sliderPct}
              onChange={(e) => setSliderPct(Number(e.target.value))}
              aria-label="Slide to compare Before and After photos"
              className="flex-1 accent-[#0064FE] cursor-pointer"
            />
            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">After</span>
          </div>
        </div>
      ) : (
        <div
          className={`grid gap-4 ${
            compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
          }`}
        >
          {/* Before Photo Card */}
          <div className="rounded-2xl border border-orange-200/90 dark:border-[#FF6500]/40 border-t-4 border-t-[#FF6500] bg-white dark:bg-[#071636] overflow-hidden shadow-xs">
            <div className="px-4 py-2.5 bg-gradient-to-r from-orange-50/90 to-[#F3F6FB] dark:from-[#261206]/70 dark:to-[#041029] border-b border-orange-200/80 dark:border-[#FF6500]/30 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#FF6500] dark:text-[#FF9C00]">
                Before — Citizen Hazard Photo
              </span>
              {beforePhoto && (
                <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {formatIstTimestamp(beforePhoto.capturedAt)}
                </span>
              )}
            </div>
            {beforePhoto ? (
              <>
                <div className="aspect-[4/3] bg-slate-100 dark:bg-[#020B1E]">
                  <img
                    src={beforePhoto.dataUrl}
                    alt={beforePhoto.caption || 'Before hazard citizen photo'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                {beforePhoto.caption && (
                  <p className="p-3.5 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-200 dark:border-[#1E3A73]/60">
                    {beforePhoto.caption}
                  </p>
                )}
              </>
            ) : (
              <div className="aspect-[4/3] flex flex-col items-center justify-center p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                <Camera className="w-6 h-6 text-slate-300 dark:text-slate-600 mb-2" aria-hidden="true" />
                <span>No Before photo submitted by reporter</span>
              </div>
            )}
          </div>

          {/* After Photo Card */}
          <div className="rounded-2xl border border-emerald-200/90 dark:border-emerald-500/40 border-t-4 border-t-emerald-500 bg-white dark:bg-[#071636] overflow-hidden shadow-xs">
            <div className="px-4 py-2.5 bg-gradient-to-r from-emerald-50/90 to-[#F3F6FB] dark:from-emerald-950/45 dark:to-[#041029] border-b border-emerald-200/80 dark:border-emerald-500/30 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5">
                {afterPhoto ? (
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Clock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                )}
                <span>After — Problem Solved Photo</span>
              </span>
              {afterPhoto && (
                <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {formatIstTimestamp(afterPhoto.capturedAt)}
                </span>
              )}
            </div>
            {afterPhoto ? (
              <>
                <div className="aspect-[4/3] bg-slate-100 dark:bg-[#020B1E]">
                  <img
                    src={afterPhoto.dataUrl}
                    alt={afterPhoto.caption || 'After problem solved field team photo'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-3.5 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-200 dark:border-[#1E3A73]/60 space-y-1">
                  {afterPhoto.caption && <p>{afterPhoto.caption}</p>}
                  <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    {status === 'resolved'
                      ? 'Verified & approved by authorized supervisor'
                      : 'Submitted by field team · Pending authorized verification'}
                  </p>
                </div>
              </>
            ) : (
              <div className="aspect-[4/3] flex flex-col items-center justify-center p-6 text-center text-xs text-slate-500 dark:text-slate-400 bg-[#F3F6FB]/50 dark:bg-[#041029]/60">
                <Clock className="w-6 h-6 text-slate-300 dark:text-slate-600 mb-2" aria-hidden="true" />
                <span className="max-w-[220px]">
                  Pending problem resolution. Field team will upload an After photo once
                  repaired.
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
