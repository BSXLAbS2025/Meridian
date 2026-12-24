import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { XMLParser } from 'fast-xml-parser';

type NewsCategory = 'world' | 'science' | 'technology' | 'curiosity';

interface FeedSource {
  id: string;
  name: string;
  category: NewsCategory;
  url: string;
  type: 'rss' | 'atom';
}

interface NewsArticle {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  category: NewsCategory;
  publishedAt: string;
  imageUrl: string | null;
}

interface HistoricalEvent {
  year: number;
  text: string;
  title: string;
  url: string;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_CATEGORIES = new Set(['all', 'world', 'science', 'technology', 'curiosity']);

// Strictly allowlisted public RSS/Atom feeds (never accepted from user input)
const FEED_SOURCES: FeedSource[] = [
  {
    id: 'bbc-world',
    name: 'BBC World',
    category: 'world',
    url: 'https://feeds.bbci.co.uk/news/world/rss.xml',
    type: 'rss',
  },
  {
    id: 'npr-world',
    name: 'NPR World',
    category: 'world',
    url: 'https://feeds.npr.org/1004/rss.xml',
    type: 'rss',
  },
  {
    id: 'bbc-science',
    name: 'BBC Science',
    category: 'science',
    url: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml',
    type: 'rss',
  },
  {
    id: 'nasa',
    name: 'NASA',
    category: 'science',
    url: 'https://www.nasa.gov/news-release/feed/',
    type: 'rss',
  },
  {
    id: 'ars-tech',
    name: 'Ars Technica',
    category: 'technology',
    url: 'https://feeds.arstechnica.com/arstechnica/index',
    type: 'rss',
  },
  {
    id: 'verge',
    name: 'The Verge',
    category: 'technology',
    url: 'https://www.theverge.com/rss/index.xml',
    type: 'atom',
  },
  {
    id: 'atlas-obscura',
    name: 'Atlas Obscura',
    category: 'curiosity',
    url: 'https://www.atlasobscura.com/feeds/latest',
    type: 'rss',
  },
  {
    id: 'guardian-culture',
    name: 'The Guardian',
    category: 'curiosity',
    url: 'https://www.theguardian.com/culture/rss',
    type: 'rss',
  },
];

const MAX_RESPONSE_BYTES = 1_500_000;
const FEED_TIMEOUT_MS = 6_000;
const NEWS_CACHE_TTL_MS = 10 * 60 * 1000;
const MANUAL_REFRESH_COOLDOWN_MS = 15 * 1000;
const HISTORY_CACHE_TTL_MS = 60 * 60 * 1000;

let newsCache: { timestamp: number; articles: NewsArticle[]; sourcesLoaded: string[] } | null = null;
let lastManualRefresh = 0;
let historyCache: { dateKey: string; timestamp: number; events: HistoricalEvent[] } | null = null;

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  processEntities: false,
  trimValues: true,
});

function decodeEntities(input: string): string {
  const named: Record<string, string> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
    rsquo: '’',
    lsquo: '‘',
    rdquo: '”',
    ldquo: '“',
    ndash: '–',
    mdash: '—',
    hellip: '…',
  };

  // Single-pass decode to avoid double-unescaping edge cases
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-fA-F]+);|&#(\d+);|&([a-zA-Z]+);/g, (match, hex, dec, name) => {
      if (hex) {
        const code = Number.parseInt(hex, 16);
        return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
      }
      if (dec) {
        const code = Number.parseInt(dec, 10);
        return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
      }
      if (name && Object.prototype.hasOwnProperty.call(named, name.toLowerCase())) {
        return named[name.toLowerCase()];
      }
      return match;
    });
}

function stripTagsToPlainText(value: unknown, maxLength = 340): string {
  if (value === null || value === undefined) return '';
  let raw = '';
  if (typeof value === 'string') {
    raw = value;
  } else if (typeof value === 'object' && '#text' in value) {
    raw = String((value as Record<string, unknown>)['#text'] ?? '');
  } else {
    raw = String(value);
  }

  const decoded = decodeEntities(raw);
  const withoutTags = decoded
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (withoutTags.length <= maxLength) return withoutTags;
  const sliced = withoutTags.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > maxLength * 0.6 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

function sanitizeHttpUrl(candidate: unknown): string | null {
  if (typeof candidate !== 'string') return null;
  const trimmed = candidate.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function extractImageUrl(item: Record<string, unknown>): string | null {
  const mediaContent = item['media:content'];
  if (mediaContent) {
    const list = Array.isArray(mediaContent) ? mediaContent : [mediaContent];
    for (const entry of list) {
      if (entry && typeof entry === 'object') {
        const url = sanitizeHttpUrl((entry as Record<string, unknown>)['@_url']);
        if (url) return url;
      }
    }
  }

  const mediaThumb = item['media:thumbnail'];
  if (mediaThumb) {
    const list = Array.isArray(mediaThumb) ? mediaThumb : [mediaThumb];
    for (const entry of list) {
      if (entry && typeof entry === 'object') {
        const url = sanitizeHttpUrl((entry as Record<string, unknown>)['@_url']);
        if (url) return url;
      }
    }
  }

  const enclosure = item.enclosure;
  if (enclosure && typeof enclosure === 'object') {
    const enc = enclosure as Record<string, unknown>;
    const encType = typeof enc['@_type'] === 'string' ? enc['@_type'] : '';
    if (!encType || encType.startsWith('image/')) {
      const url = sanitizeHttpUrl(enc['@_url']);
      if (url) return url;
    }
  }

  // Fallback: extract first image src from HTML description if strictly https
  const rawDesc = typeof item.description === 'string'
    ? item.description
    : typeof item.content === 'string'
      ? item.content
      : '';
  if (rawDesc) {
    const imgMatch = decodeEntities(rawDesc).match(/<img[^>]+src=["'](https:\/\/[^"']+)["']/i);
    if (imgMatch?.[1]) {
      const safeUrl = sanitizeHttpUrl(imgMatch[1]);
      if (safeUrl) return safeUrl;
    }
  }

  return null;
}

function toArray<T>(value: T | T[] | undefined): T[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function hashId(sourceId: string, url: string): string {
  let hash = 0;
  const str = `${sourceId}:${url}`;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return `${sourceId}-${Math.abs(hash).toString(36)}`;
}

async function fetchTextWithLimit(url: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FEED_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'MeridianWorldTime/1.0 (+https://example.org)',
        Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, application/json;q=0.9',
      },
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const text = await response.text();
    if (text.length > MAX_RESPONSE_BYTES) {
      return text.slice(0, MAX_RESPONSE_BYTES);
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchFeed(source: FeedSource): Promise<NewsArticle[]> {
  const xmlText = await fetchTextWithLimit(source.url);
  const parsed = xmlParser.parse(xmlText) as Record<string, unknown>;
  const articles: NewsArticle[] = [];

  if (source.type === 'atom') {
    const feed = parsed.feed as Record<string, unknown> | undefined;
    const entries = toArray(feed?.entry as Record<string, unknown> | Record<string, unknown>[] | undefined);
    for (const entry of entries.slice(0, 8)) {
      const title = stripTagsToPlainText(entry.title, 160);
      let linkCandidate: unknown = null;
      const links = toArray(entry.link as Record<string, unknown> | Record<string, unknown>[] | string | undefined);
      for (const l of links) {
        if (typeof l === 'string') {
          linkCandidate = l;
          break;
        }
        if (l && typeof l === 'object') {
          const rel = (l as Record<string, unknown>)['@_rel'];
          const href = (l as Record<string, unknown>)['@_href'];
          if ((!rel || rel === 'alternate') && typeof href === 'string') {
            linkCandidate = href;
            break;
          }
        }
      }
      const url = sanitizeHttpUrl(linkCandidate);
      if (!title || !url) continue;

      const summary = stripTagsToPlainText(entry.summary ?? entry.content, 280);
      const rawDate = typeof entry.published === 'string'
        ? entry.published
        : typeof entry.updated === 'string'
          ? entry.updated
          : '';
      const dateObj = rawDate ? new Date(rawDate) : new Date();
      const publishedAt = Number.isNaN(dateObj.getTime()) ? new Date().toISOString() : dateObj.toISOString();

      articles.push({
        id: hashId(source.id, url),
        title,
        summary,
        url,
        source: source.name,
        category: source.category,
        publishedAt,
        imageUrl: extractImageUrl(entry),
      });
    }
  } else {
    const rss = parsed.rss as Record<string, unknown> | undefined;
    const channel = rss?.channel as Record<string, unknown> | undefined;
    const items = toArray(channel?.item as Record<string, unknown> | Record<string, unknown>[] | undefined);
    for (const item of items.slice(0, 8)) {
      const title = stripTagsToPlainText(item.title, 160);
      const linkField = item.link;
      const linkStr = typeof linkField === 'string'
        ? linkField
        : linkField && typeof linkField === 'object' && '#text' in linkField
          ? String((linkField as Record<string, unknown>)['#text'])
          : '';
      const url = sanitizeHttpUrl(linkStr);
      if (!title || !url) continue;

      const summary = stripTagsToPlainText(item.description ?? item['content:encoded'], 280);
      const rawDate = typeof item.pubDate === 'string'
        ? item.pubDate
        : typeof item['dc:date'] === 'string'
          ? item['dc:date']
          : '';
      const dateObj = rawDate ? new Date(rawDate) : new Date();
      const publishedAt = Number.isNaN(dateObj.getTime()) ? new Date().toISOString() : dateObj.toISOString();

      articles.push({
        id: hashId(source.id, url),
        title,
        summary,
        url,
        source: source.name,
        category: source.category,
        publishedAt,
        imageUrl: extractImageUrl(item),
      });
    }
  }

  return articles;
}

async function loadAllNews(forceRefresh: boolean): Promise<{ articles: NewsArticle[]; sourcesLoaded: string[]; cached: boolean; updatedAt: string }> {
  const now = Date.now();
  if (newsCache && !forceRefresh && now - newsCache.timestamp < NEWS_CACHE_TTL_MS) {
    return {
      articles: newsCache.articles,
      sourcesLoaded: newsCache.sourcesLoaded,
      cached: true,
      updatedAt: new Date(newsCache.timestamp).toISOString(),
    };
  }

  if (forceRefresh && newsCache && now - lastManualRefresh < MANUAL_REFRESH_COOLDOWN_MS) {
    return {
      articles: newsCache.articles,
      sourcesLoaded: newsCache.sourcesLoaded,
      cached: true,
      updatedAt: new Date(newsCache.timestamp).toISOString(),
    };
  }

  if (forceRefresh) {
    lastManualRefresh = now;
  }

  const settled = await Promise.allSettled(FEED_SOURCES.map((source) => fetchFeed(source)));
  const combined: NewsArticle[] = [];
  const sourcesLoaded: string[] = [];
  const seenUrls = new Set<string>();

  settled.forEach((result, index) => {
    if (result.status === 'fulfilled' && result.value.length > 0) {
      sourcesLoaded.push(FEED_SOURCES[index].name);
      for (const article of result.value) {
        if (!seenUrls.has(article.url)) {
          seenUrls.add(article.url);
          combined.push(article);
        }
      }
    }
  });

  // Sort newest first while deduplicating exact duplicates
  combined.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

  if (combined.length > 0) {
    newsCache = {
      timestamp: now,
      articles: combined,
      sourcesLoaded,
    };
  } else if (newsCache) {
    return {
      articles: newsCache.articles,
      sourcesLoaded: newsCache.sourcesLoaded,
      cached: true,
      updatedAt: new Date(newsCache.timestamp).toISOString(),
    };
  }

  return {
    articles: combined,
    sourcesLoaded,
    cached: false,
    updatedAt: new Date(now).toISOString(),
  };
}

async function loadOnThisDay(): Promise<{ dateLabel: string; events: HistoricalEvent[] }> {
  const now = new Date();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  const dateKey = `${month}-${day}`;
  const dateLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(now);

  if (historyCache && historyCache.dateKey === dateKey && Date.now() - historyCache.timestamp < HISTORY_CACHE_TTL_MS) {
    return { dateLabel, events: historyCache.events };
  }

  const endpoint = `https://en.wikipedia.org/api/rest_v1/feed/onthisday/selected/${month}/${day}`;
  const text = await fetchTextWithLimit(endpoint);
  const data = JSON.parse(text) as { selected?: Array<{ year?: number; text?: string; pages?: Array<{ normalizedtitle?: string; content_urls?: { desktop?: { page?: string } } }> }> };

  const selected = Array.isArray(data.selected) ? data.selected : [];
  const events: HistoricalEvent[] = [];

  for (const entry of selected.slice(0, 6)) {
    if (typeof entry.year !== 'number' || typeof entry.text !== 'string') continue;
    const firstPage = entry.pages?.[0];
    const url = sanitizeHttpUrl(firstPage?.content_urls?.desktop?.page) ?? 'https://en.wikipedia.org';
    const title = stripTagsToPlainText(firstPage?.normalizedtitle ?? 'On this day', 80);
    events.push({
      year: entry.year,
      text: stripTagsToPlainText(entry.text, 220),
      title,
      url,
    });
  }

  if (events.length > 0) {
    historyCache = { dateKey, timestamp: Date.now(), events };
  }

  return { dateLabel, events };
}

async function startServer() {
  const app = express();
  const PORT = Number.parseInt(process.env.PORT ?? '3000', 10) || 3000;
  const isProduction = process.env.NODE_ENV === 'production';

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/news', async (req, res) => {
    try {
      const rawCategory = typeof req.query.category === 'string' ? req.query.category.toLowerCase() : 'all';
      const category = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : 'all';
      const forceRefresh = req.query.refresh === '1';

      const result = await loadAllNews(forceRefresh);
      const filtered = category === 'all'
        ? result.articles
        : result.articles.filter((article) => article.category === category);

      res.json({
        category,
        articles: filtered.slice(0, 32),
        total: filtered.length,
        sourcesLoaded: result.sourcesLoaded,
        updatedAt: result.updatedAt,
        cached: result.cached,
      });
    } catch {
      res.status(502).json({
        error: 'Unable to reach live news feeds right now. Please try again shortly.',
        articles: [],
        sourcesLoaded: [],
      });
    }
  });

  app.get('/api/on-this-day', async (_req, res) => {
    try {
      const data = await loadOnThisDay();
      res.json(data);
    } catch {
      res.status(502).json({
        error: 'Historical archive is temporarily unavailable.',
        events: [],
      });
    }
  });

  if (!isProduction) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Meridian server running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Meridian server:', err);
  process.exit(1);
});
