import { useState } from 'react';
import { Check, LocateFixed, MapPin, Navigation, Search } from 'lucide-react';
import { BHILAI_ZONES } from '../data/bhilaiSeedData';
import {
  INDIA_CITY_PRESETS,
  INDIA_STATES_AND_UTS,
  lookupIndianPinCode,
  projectIndiaLatLngToPct,
} from '../data/indiaLocations';
import { LocationInputMethod } from '../types/hazard';

export interface LocationValue {
  state: string;
  city: string;
  pinCode: string;
  zone: string;
  landmark: string;
  locationSource: LocationInputMethod;
  lat: number;
  lng: number;
  xPct: number;
  yPct: number;
}

interface IndiaLocationInputProps {
  value: LocationValue;
  onChange: (next: LocationValue) => void;
}

export function IndiaLocationInput({ value, onChange }: IndiaLocationInputProps) {
  const [citySearch, setCitySearch] = useState('');
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [gpsMessage, setGpsMessage] = useState<string | null>(null);
  const [pinMatchMessage, setPinMatchMessage] = useState<string | null>(null);

  const filteredPresets = INDIA_CITY_PRESETS.filter((preset) => {
    const q = citySearch.trim().toLowerCase();
    if (!q) return true;
    return (
      preset.city.toLowerCase().includes(q) ||
      preset.state.toLowerCase().includes(q) ||
      preset.samplePin.includes(q)
    );
  }).slice(0, 8);

  const handleCityPreset = (preset: (typeof INDIA_CITY_PRESETS)[number]) => {
    const projected =
      preset.city === 'Bhilai'
        ? { xPct: BHILAI_ZONES[0].xPct, yPct: BHILAI_ZONES[0].yPct }
        : projectIndiaLatLngToPct(preset.lat, preset.lng);

    setPinMatchMessage(null);
    setGpsMessage(null);
    onChange({
      ...value,
      state: preset.state,
      city: preset.city,
      pinCode: preset.samplePin,
      zone: preset.city === 'Bhilai' ? BHILAI_ZONES[0].name : value.zone,
      locationSource: preset.city === 'Bhilai' ? 'pilot_preset' : 'manual',
      lat: preset.lat,
      lng: preset.lng,
      xPct: projected.xPct,
      yPct: projected.yPct,
    });
  };

  const handlePinChange = (rawPin: string) => {
    const digitsOnly = rawPin.replace(/\D/g, '').slice(0, 6);
    if (digitsOnly.length === 6) {
      const resolved = lookupIndianPinCode(digitsOnly);
      if (resolved) {
        const isBhilaiPin = digitsOnly.startsWith('4900');
        const projected = isBhilaiPin
          ? { xPct: BHILAI_ZONES[0].xPct, yPct: BHILAI_ZONES[0].yPct }
          : projectIndiaLatLngToPct(resolved.lat, resolved.lng);

        setPinMatchMessage(
          resolved.cityHint
            ? `Detected ${resolved.cityHint}, ${resolved.state}`
            : `Detected ${resolved.state}`
        );
        onChange({
          ...value,
          pinCode: digitsOnly,
          state: resolved.state,
          city: resolved.cityHint ? resolved.cityHint.split(' / ')[0] : value.city,
          locationSource: 'pincode',
          lat: resolved.lat,
          lng: resolved.lng,
          xPct: projected.xPct,
          yPct: projected.yPct,
        });
        return;
      }
      setPinMatchMessage('Valid 6-digit PIN entered. Please confirm your State and City below.');
    } else {
      setPinMatchMessage(null);
    }

    onChange({
      ...value,
      pinCode: digitsOnly,
    });
  };

  const handleUseCurrentLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('error');
      setGpsMessage('Location services are unavailable in this browser. Use PIN code or city fields below.');
      return;
    }

    setGpsStatus('loading');
    setGpsMessage('Requesting approximate GPS coordinates...');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        // Round to 3 decimal places (~110m area) to protect citizen home privacy
        const roundedLat = Number(position.coords.latitude.toFixed(3));
        const roundedLng = Number(position.coords.longitude.toFixed(3));
        const projected = projectIndiaLatLngToPct(roundedLat, roundedLng);

        setGpsStatus('success');
        setGpsMessage(
          `Captured approximate coordinates (${roundedLat}°N, ${roundedLng}°E · rounded for privacy). Confirm City/Locality below.`
        );
        onChange({
          ...value,
          locationSource: 'gps',
          lat: roundedLat,
          lng: roundedLng,
          xPct: projected.xPct,
          yPct: projected.yPct,
        });
      },
      () => {
        setGpsStatus('error');
        setGpsMessage(
          'Location permission was declined or timed out. Enter your 6-digit PIN code or select State & City below.'
        );
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  };

  const isBhilaiSelected = value.city.trim().toLowerCase() === 'bhilai';

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <span className="text-sm font-semibold text-[#011C4A] dark:text-slate-100">
          2. Incident Location (Anywhere in India)
        </span>
        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={gpsStatus === 'loading'}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0064FE] dark:text-blue-400 bg-[#0064FE]/8 dark:bg-[#0064FE]/15 hover:bg-[#0064FE]/15 dark:hover:bg-[#0064FE]/25 border border-[#0064FE]/25 dark:border-blue-500/30 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
        >
          <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            {gpsStatus === 'loading' ? 'Detecting Location...' : 'Use Current Location (GPS)'}
          </span>
        </button>
      </div>

      {gpsMessage && (
        <div
          role="status"
          className={`p-3 rounded-lg border text-xs leading-relaxed flex items-start gap-2 ${
            gpsStatus === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : gpsStatus === 'error'
                ? 'bg-[#FF9C00]/10 border-[#FF9C00]/30 text-[#011C4A] dark:text-amber-200'
                : 'bg-[#F3F6FB] dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
          }`}
        >
          <LocateFixed className="w-4 h-4 shrink-0 mt-0.5 text-[#0064FE] dark:text-blue-400" aria-hidden="true" />
          <span>{gpsMessage}</span>
        </div>
      )}

      {/* Quick City Selector + 6-Digit PIN Smart Fill */}
      <div className="p-4 rounded-2xl bg-gradient-to-br from-[#F3F6FB] to-blue-50/40 dark:from-[#041029] dark:to-[#0A2252]/65 border border-slate-200 dark:border-[#1E3A73]/80 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="india-pin" className="block text-xs font-semibold text-[#011C4A] dark:text-slate-200">
              6-Digit PIN Code (Auto-fills State)
            </label>
            <input
              id="india-pin"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={value.pinCode}
              onChange={(e) => handlePinChange(e.target.value)}
              placeholder="e.g., 490006, 400001, 560001"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-[#1E3A73] bg-white dark:bg-[#020B1E] font-mono text-sm text-[#011C4A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
            {pinMatchMessage && (
              <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1 pt-0.5">
                <Check className="w-3 h-3" aria-hidden="true" />
                <span>{pinMatchMessage}</span>
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label htmlFor="quick-city-search" className="block text-xs font-semibold text-[#011C4A] dark:text-slate-200">
              Quick-Select Indian City
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="quick-city-search"
                type="text"
                value={citySearch}
                onChange={(e) => setCitySearch(e.target.value)}
                placeholder="Filter city (e.g., Pune, Delhi, Bhilai)..."
                className="w-full h-10 pl-8 pr-3 rounded-lg border border-slate-300 dark:border-[#1E3A73] bg-white dark:bg-[#020B1E] text-xs text-[#011C4A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {filteredPresets.map((preset) => {
            const active =
              value.city.toLowerCase() === preset.city.toLowerCase() &&
              value.state === preset.state;
            return (
              <button
                key={`${preset.city}-${preset.state}`}
                type="button"
                onClick={() => handleCityPreset(preset)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#011C4A] dark:bg-[#0064FE] text-white border-[#011C4A] dark:border-[#0064FE]'
                    : 'bg-white dark:bg-[#020B1E] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-[#1E3A73] hover:border-[#0064FE]'
                }`}
              >
                {preset.city}
              </button>
            );
          })}
        </div>
      </div>

      {/* Structured State / City / Area Fields */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="report-state" className="block text-xs font-semibold text-[#011C4A] dark:text-slate-200">
            State / Union Territory *
          </label>
          <select
            id="report-state"
            value={value.state}
            onChange={(e) =>
              onChange({
                ...value,
                state: e.target.value,
                locationSource: 'manual',
              })
            }
            className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#011C4A] dark:text-slate-100"
          >
            {INDIA_STATES_AND_UTS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="report-city" className="block text-xs font-semibold text-[#011C4A] dark:text-slate-200">
            City / Town / District *
          </label>
          <input
            id="report-city"
            type="text"
            value={value.city}
            onChange={(e) =>
              onChange({
                ...value,
                city: e.target.value,
                locationSource: 'manual',
              })
            }
            placeholder="Enter any Indian city, town, or village"
            className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#011C4A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
            required
          />
        </div>
      </div>

      {/* Locality / Sector */}
      <div className="space-y-1.5">
        <label htmlFor="report-zone" className="block text-xs font-semibold text-[#011C4A] dark:text-slate-200">
          Locality / Ward / Sector *
        </label>
        {isBhilaiSelected ? (
          <div className="space-y-2">
            <select
              id="report-zone"
              value={
                BHILAI_ZONES.some((z) => z.name === value.zone)
                  ? value.zone
                  : 'custom'
              }
              onChange={(e) => {
                const picked = e.target.value;
                const found = BHILAI_ZONES.find((z) => z.name === picked);
                if (found) {
                  onChange({
                    ...value,
                    zone: found.name,
                    lat: found.demoLat,
                    lng: found.demoLng,
                    xPct: found.xPct,
                    yPct: found.yPct,
                  });
                } else {
                  onChange({ ...value, zone: '' });
                }
              }}
              className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#011C4A] dark:text-slate-100"
            >
              {BHILAI_ZONES.map((z) => (
                <option key={z.id} value={z.name}>
                  {z.name}
                </option>
              ))}
              <option value="custom">Other Bhilai locality / ward...</option>
            </select>
            {!BHILAI_ZONES.some((z) => z.name === value.zone) && (
              <input
                type="text"
                value={value.zone}
                onChange={(e) => onChange({ ...value, zone: e.target.value })}
                placeholder="Enter your Bhilai ward or colony name"
                className="w-full h-10 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#011C4A] dark:text-slate-100"
              />
            )}
          </div>
        ) : (
          <input
            id="report-zone"
            type="text"
            value={value.zone}
            onChange={(e) => onChange({ ...value, zone: e.target.value })}
            placeholder="e.g., Indiranagar Ward 80, Kothrud, Lajpat Nagar II"
            className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#011C4A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
            required
          />
        )}
      </div>

      {/* Street / Landmark */}
      <div className="space-y-1.5">
        <label htmlFor="report-landmark" className="block text-xs font-semibold text-[#011C4A] dark:text-slate-200">
          Nearest Street, Pole Number, or Public Landmark *
        </label>
        <div className="relative">
          <MapPin
            className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            id="report-landmark"
            type="text"
            value={value.landmark}
            onChange={(e) => onChange({ ...value, landmark: e.target.value })}
            placeholder="e.g., Opposite Main Market Gate, Pole #14, near Bus Stop"
            className="w-full h-11 pl-10 pr-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#011C4A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
            required
          />
        </div>
      </div>
    </div>
  );
}
