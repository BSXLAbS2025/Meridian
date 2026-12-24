import { CityDefinition } from '../types';

export const WORLD_CITIES: CityDefinition[] = [
  { id: 'nyc', city: 'New York', country: 'United States', region: 'Americas', timeZone: 'America/New_York', lat: 40.7128, lon: -74.006, note: 'Eastern Seaboard' },
  { id: 'sfo', city: 'San Francisco', country: 'United States', region: 'Americas', timeZone: 'America/Los_Angeles', lat: 37.7749, lon: -122.4194, note: 'Pacific Coast' },
  { id: 'chi', city: 'Chicago', country: 'United States', region: 'Americas', timeZone: 'America/Chicago', lat: 41.8781, lon: -87.6298, note: 'Great Lakes' },
  { id: 'tor', city: 'Toronto', country: 'Canada', region: 'Americas', timeZone: 'America/Toronto', lat: 43.6532, lon: -79.3832, note: 'Lake Ontario' },
  { id: 'mex', city: 'Mexico City', country: 'Mexico', region: 'Americas', timeZone: 'America/Mexico_City', lat: 19.4326, lon: -99.1332, note: 'Valley of Mexico' },
  { id: 'sao', city: 'São Paulo', country: 'Brazil', region: 'Americas', timeZone: 'America/Sao_Paulo', lat: -23.5505, lon: -46.6333, note: 'Atlantic Plateau' },
  { id: 'bue', city: 'Buenos Aires', country: 'Argentina', region: 'Americas', timeZone: 'America/Argentina/Buenos_Aires', lat: -34.6037, lon: -58.3816, note: 'Río de la Plata' },
  { id: 'hnl', city: 'Honolulu', country: 'United States', region: 'Americas', timeZone: 'Pacific/Honolulu', lat: 21.3069, lon: -157.8583, note: 'Mid-Pacific' },
  { id: 'lon', city: 'London', country: 'United Kingdom', region: 'Europe', timeZone: 'Europe/London', lat: 51.5072, lon: -0.1276, note: 'Prime Meridian' },
  { id: 'par', city: 'Paris', country: 'France', region: 'Europe', timeZone: 'Europe/Paris', lat: 48.8566, lon: 2.3522, note: 'Seine Basin' },
  { id: 'zrh', city: 'Zurich', country: 'Switzerland', region: 'Europe', timeZone: 'Europe/Zurich', lat: 47.3769, lon: 8.5417, note: 'Alpine Foothills' },
  { id: 'ber', city: 'Berlin', country: 'Germany', region: 'Europe', timeZone: 'Europe/Berlin', lat: 52.52, lon: 13.405, note: 'Central Europe' },
  { id: 'rek', city: 'Reykjavik', country: 'Iceland', region: 'Europe', timeZone: 'Atlantic/Reykjavik', lat: 64.1466, lon: -21.9426, note: 'North Atlantic' },
  { id: 'lis', city: 'Lisbon', country: 'Portugal', region: 'Europe', timeZone: 'Europe/Lisbon', lat: 38.7223, lon: -9.1393, note: 'Tagus Estuary' },
  { id: 'ath', city: 'Athens', country: 'Greece', region: 'Europe', timeZone: 'Europe/Athens', lat: 37.9838, lon: 23.7275, note: 'Aegean Coast' },
  { id: 'ist', city: 'Istanbul', country: 'Turkey', region: 'Europe', timeZone: 'Europe/Istanbul', lat: 41.0082, lon: 28.9784, note: 'Bosphorus Strait' },
  { id: 'cai', city: 'Cairo', country: 'Egypt', region: 'Middle East & Africa', timeZone: 'Africa/Cairo', lat: 30.0444, lon: 31.2357, note: 'Nile Delta' },
  { id: 'nbo', city: 'Nairobi', country: 'Kenya', region: 'Middle East & Africa', timeZone: 'Africa/Nairobi', lat: -1.2921, lon: 36.8219, note: 'East African Rift' },
  { id: 'cpt', city: 'Cape Town', country: 'South Africa', region: 'Middle East & Africa', timeZone: 'Africa/Johannesburg', lat: -33.9249, lon: 18.4241, note: 'Table Bay' },
  { id: 'dxb', city: 'Dubai', country: 'United Arab Emirates', region: 'Middle East & Africa', timeZone: 'Asia/Dubai', lat: 25.2048, lon: 55.2708, note: 'Arabian Gulf' },
  { id: 'bom', city: 'Mumbai', country: 'India', region: 'Asia-Pacific', timeZone: 'Asia/Kolkata', lat: 19.076, lon: 72.8777, note: 'Arabian Sea' },
  { id: 'bkk', city: 'Bangkok', country: 'Thailand', region: 'Asia-Pacific', timeZone: 'Asia/Bangkok', lat: 13.7563, lon: 100.5018, note: 'Chao Phraya' },
  { id: 'sin', city: 'Singapore', country: 'Singapore', region: 'Asia-Pacific', timeZone: 'Asia/Singapore', lat: 1.3521, lon: 103.8198, note: 'Equatorial Strait' },
  { id: 'hkg', city: 'Hong Kong', country: 'China', region: 'Asia-Pacific', timeZone: 'Asia/Hong_Kong', lat: 22.3193, lon: 114.1694, note: 'Victoria Harbour' },
  { id: 'sel', city: 'Seoul', country: 'South Korea', region: 'Asia-Pacific', timeZone: 'Asia/Seoul', lat: 37.5665, lon: 126.978, note: 'Han River' },
  { id: 'tyo', city: 'Tokyo', country: 'Japan', region: 'Asia-Pacific', timeZone: 'Asia/Tokyo', lat: 35.6762, lon: 139.6503, note: 'Tokyo Bay' },
  { id: 'syd', city: 'Sydney', country: 'Australia', region: 'Asia-Pacific', timeZone: 'Australia/Sydney', lat: -33.8688, lon: 151.2093, note: 'Tasman Coast' },
  { id: 'akl', city: 'Auckland', country: 'New Zealand', region: 'Asia-Pacific', timeZone: 'Pacific/Auckland', lat: -36.8485, lon: 174.7633, note: 'Hauraki Gulf' },
];

export const DEFAULT_PINNED_CITY_IDS = ['lon', 'nyc', 'tyo', 'sfo', 'dxb', 'syd'];

export function getCityById(id: string): CityDefinition | undefined {
  return WORLD_CITIES.find((c) => c.id === id);
}

export function findLocalDefaultCity(): CityDefinition {
  try {
    const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const match = WORLD_CITIES.find((c) => c.timeZone === localTz);
    if (match) return match;
  } catch {
    // Fallback below
  }
  return WORLD_CITIES.find((c) => c.id === 'lon') ?? WORLD_CITIES[0];
}
