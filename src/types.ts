export type NewsCategory = 'all' | 'world' | 'science' | 'technology' | 'curiosity';

export interface CityDefinition {
  id: string;
  city: string;
  country: string;
  region: 'Americas' | 'Europe' | 'Asia-Pacific' | 'Middle East & Africa';
  timeZone: string;
  lat: number;
  lon: number;
  note: string;
}

export interface NewsArticle {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  category: Exclude<NewsCategory, 'all'>;
  publishedAt: string;
  imageUrl: string | null;
}

export interface HistoricalEvent {
  year: number;
  text: string;
  title: string;
  url: string;
}

export type DaylightPhase = 'Day' | 'Dawn' | 'Dusk' | 'Night';
