export const INDIA_STATES_AND_UTS: string[] = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi (NCT)',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

export interface IndiaCityPreset {
  city: string;
  state: string;
  samplePin: string;
  lat: number;
  lng: number;
}

export const INDIA_CITY_PRESETS: IndiaCityPreset[] = [
  { city: 'Bhilai', state: 'Chhattisgarh', samplePin: '490006', lat: 21.1938, lng: 81.3509 },
  { city: 'Raipur', state: 'Chhattisgarh', samplePin: '492001', lat: 21.2514, lng: 81.6296 },
  { city: 'Durg', state: 'Chhattisgarh', samplePin: '491001', lat: 21.1904, lng: 81.2849 },
  { city: 'Bilaspur', state: 'Chhattisgarh', samplePin: '495001', lat: 22.0797, lng: 82.1409 },
  { city: 'New Delhi', state: 'Delhi (NCT)', samplePin: '110001', lat: 28.6139, lng: 77.209 },
  { city: 'Mumbai', state: 'Maharashtra', samplePin: '400001', lat: 19.076, lng: 72.8777 },
  { city: 'Pune', state: 'Maharashtra', samplePin: '411001', lat: 18.5204, lng: 73.8567 },
  { city: 'Nagpur', state: 'Maharashtra', samplePin: '440001', lat: 21.1458, lng: 79.0882 },
  { city: 'Bengaluru', state: 'Karnataka', samplePin: '560001', lat: 12.9716, lng: 77.5946 },
  { city: 'Hyderabad', state: 'Telangana', samplePin: '500001', lat: 17.385, lng: 78.4867 },
  { city: 'Chennai', state: 'Tamil Nadu', samplePin: '600001', lat: 13.0827, lng: 80.2707 },
  { city: 'Kolkata', state: 'West Bengal', samplePin: '700001', lat: 22.5726, lng: 88.3639 },
  { city: 'Ahmedabad', state: 'Gujarat', samplePin: '380001', lat: 23.0225, lng: 72.5714 },
  { city: 'Jaipur', state: 'Rajasthan', samplePin: '302001', lat: 26.9124, lng: 75.7873 },
  { city: 'Lucknow', state: 'Uttar Pradesh', samplePin: '226001', lat: 26.8467, lng: 80.9462 },
  { city: 'Bhopal', state: 'Madhya Pradesh', samplePin: '462001', lat: 23.2599, lng: 77.4126 },
  { city: 'Indore', state: 'Madhya Pradesh', samplePin: '452001', lat: 22.7196, lng: 75.8577 },
  { city: 'Bhubaneswar', state: 'Odisha', samplePin: '751001', lat: 20.2961, lng: 85.8245 },
  { city: 'Patna', state: 'Bihar', samplePin: '800001', lat: 25.5941, lng: 85.1376 },
  { city: 'Kochi', state: 'Kerala', samplePin: '682001', lat: 9.9312, lng: 76.2673 },
  { city: 'Guwahati', state: 'Assam', samplePin: '781001', lat: 26.1445, lng: 91.7362 },
  { city: 'Chandigarh', state: 'Chandigarh', samplePin: '160001', lat: 30.7333, lng: 76.7794 },
];

export interface PinLookupResult {
  state: string;
  cityHint?: string;
  lat: number;
  lng: number;
}

/**
 * Resolves 6-digit Indian PIN code prefixes (India Post routing zones 11-85)
 * to State/UT and approximate regional center coordinates for instant citizen entry.
 */
export function lookupIndianPinCode(pin: string): PinLookupResult | null {
  const cleaned = pin.trim();
  if (!/^\d{6}$/.test(cleaned)) return null;

  const p2 = Number(cleaned.slice(0, 2));
  const p3 = Number(cleaned.slice(0, 3));

  // Specific high-frequency city prefixes first
  if (p3 === 490) return { state: 'Chhattisgarh', cityHint: 'Bhilai / Durg', lat: 21.1938, lng: 81.3509 };
  if (p3 === 491) return { state: 'Chhattisgarh', cityHint: 'Durg / Rajnandgaon', lat: 21.1904, lng: 81.2849 };
  if (p3 === 492) return { state: 'Chhattisgarh', cityHint: 'Raipur', lat: 21.2514, lng: 81.6296 };
  if (p3 === 495) return { state: 'Chhattisgarh', cityHint: 'Bilaspur', lat: 22.0797, lng: 82.1409 };
  if (p3 >= 490 && p3 <= 497) return { state: 'Chhattisgarh', lat: 21.2787, lng: 81.8661 };

  if (p2 === 11) return { state: 'Delhi (NCT)', cityHint: 'Delhi', lat: 28.6139, lng: 77.209 };
  if (p2 >= 12 && p2 <= 13) return { state: 'Haryana', lat: 29.0588, lng: 76.0856 };
  if (p2 >= 14 && p2 <= 15) return { state: 'Punjab', lat: 31.1471, lng: 75.3412 };
  if (p3 === 160) return { state: 'Chandigarh', cityHint: 'Chandigarh', lat: 30.7333, lng: 76.7794 };
  if (p2 === 17) return { state: 'Himachal Pradesh', lat: 31.1048, lng: 77.1734 };
  if (p2 >= 18 && p2 <= 19) return { state: 'Jammu and Kashmir', lat: 33.7782, lng: 76.5762 };
  if (p2 >= 20 && p2 <= 28) {
    if (p3 === 248 || p3 === 263) return { state: 'Uttarakhand', lat: 30.0668, lng: 79.0193 };
    return { state: 'Uttar Pradesh', lat: 26.8467, lng: 80.9462 };
  }
  if (p2 >= 30 && p2 <= 34) return { state: 'Rajasthan', lat: 26.9124, lng: 75.7873 };
  if (p2 >= 36 && p2 <= 39) return { state: 'Gujarat', lat: 23.0225, lng: 72.5714 };
  if (p3 === 403) return { state: 'Goa', cityHint: 'Panaji / Goa', lat: 15.2993, lng: 74.124 };
  if (p2 >= 40 && p2 <= 44) {
    if (p3 >= 400 && p3 <= 402) return { state: 'Maharashtra', cityHint: 'Mumbai', lat: 19.076, lng: 72.8777 };
    if (p3 >= 411 && p3 <= 414) return { state: 'Maharashtra', cityHint: 'Pune', lat: 18.5204, lng: 73.8567 };
    if (p3 === 440) return { state: 'Maharashtra', cityHint: 'Nagpur', lat: 21.1458, lng: 79.0882 };
    return { state: 'Maharashtra', lat: 19.7515, lng: 75.7139 };
  }
  if (p2 >= 45 && p2 <= 48) {
    if (p3 === 452) return { state: 'Madhya Pradesh', cityHint: 'Indore', lat: 22.7196, lng: 75.8577 };
    if (p3 === 462) return { state: 'Madhya Pradesh', cityHint: 'Bhopal', lat: 23.2599, lng: 77.4126 };
    return { state: 'Madhya Pradesh', lat: 23.4733, lng: 77.9479 };
  }
  if (p2 === 50) return { state: 'Telangana', cityHint: 'Hyderabad', lat: 17.385, lng: 78.4867 };
  if (p2 >= 51 && p2 <= 53) return { state: 'Andhra Pradesh', lat: 15.9129, lng: 79.74 };
  if (p2 >= 56 && p2 <= 59) {
    if (p3 === 560) return { state: 'Karnataka', cityHint: 'Bengaluru', lat: 12.9716, lng: 77.5946 };
    return { state: 'Karnataka', lat: 15.3173, lng: 75.7139 };
  }
  if (p2 >= 60 && p2 <= 64) {
    if (p3 === 605) return { state: 'Puducherry', cityHint: 'Puducherry', lat: 11.9416, lng: 79.8083 };
    if (p3 === 600) return { state: 'Tamil Nadu', cityHint: 'Chennai', lat: 13.0827, lng: 80.2707 };
    return { state: 'Tamil Nadu', lat: 11.1271, lng: 78.6569 };
  }
  if (p2 >= 67 && p2 <= 69) return { state: 'Kerala', lat: 10.8505, lng: 76.2711 };
  if (p2 >= 70 && p2 <= 74) {
    if (p3 === 700) return { state: 'West Bengal', cityHint: 'Kolkata', lat: 22.5726, lng: 88.3639 };
    if (p3 === 737) return { state: 'Sikkim', lat: 27.533, lng: 88.5122 };
    if (p3 === 744) return { state: 'Andaman and Nicobar Islands', lat: 11.7401, lng: 92.6586 };
    return { state: 'West Bengal', lat: 22.9868, lng: 87.855 };
  }
  if (p2 >= 75 && p2 <= 77) return { state: 'Odisha', lat: 20.9517, lng: 85.0985 };
  if (p2 === 78) return { state: 'Assam', lat: 26.2006, lng: 92.9376 };
  if (p2 === 79) {
    if (p3 === 799) return { state: 'Tripura', lat: 23.9408, lng: 91.9882 };
    if (p3 === 795) return { state: 'Manipur', lat: 24.6637, lng: 93.9063 };
    if (p3 === 796) return { state: 'Mizoram', lat: 23.1645, lng: 92.9376 };
    if (p3 === 797 || p3 === 798) return { state: 'Nagaland', lat: 26.1584, lng: 94.5624 };
    if (p3 === 793 || p3 === 794) return { state: 'Meghalaya', lat: 25.467, lng: 91.3662 };
    return { state: 'Arunachal Pradesh', lat: 28.218, lng: 94.7278 };
  }
  if (p2 >= 80 && p2 <= 85) {
    if (p2 >= 81 && p2 <= 83) return { state: 'Jharkhand', lat: 23.6102, lng: 85.2799 };
    return { state: 'Bihar', lat: 25.0961, lng: 85.3131 };
  }

  return null;
}

/**
 * Projects Indian latitude (6.5°N – 37°N) and longitude (68°E – 97.5°E)
 * onto percentage coordinates (xPct, yPct) for the Pan-India map viewport.
 */
export function projectIndiaLatLngToPct(lat: number, lng: number): { xPct: number; yPct: number } {
  const minLng = 67.5;
  const maxLng = 97.5;
  const minLat = 7.0;
  const maxLat = 37.0;

  const xPct = Math.min(92, Math.max(8, Math.round(((lng - minLng) / (maxLng - minLng)) * 100)));
  const yPct = Math.min(92, Math.max(8, Math.round(((maxLat - lat) / (maxLat - minLat)) * 100)));
  return { xPct, yPct };
}
