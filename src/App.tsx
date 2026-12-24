import { useCallback, useEffect, useMemo, useState } from 'react';
import { Menu, Moon, Plus, Sun, X } from 'lucide-react';
import { DEFAULT_PINNED_CITY_IDS, findLocalDefaultCity, getCityById } from './data/cities';
import { getClockParts } from './lib/time';
import { getDaylightPhase } from './lib/solar';
import { CityDefinition, HistoricalEvent, NewsArticle, NewsCategory } from './types';
import { AnalogGlassClock } from './components/AnalogGlassClock';
import { DaylightMap } from './components/DaylightMap';
import { TimeConverter } from './components/TimeConverter';
import { CityPickerModal } from './components/CityPickerModal';
import { NewsSection } from './components/NewsSection';
import { ArticleReaderModal } from './components/ArticleReaderModal';

const BG_DARK = '/src/assets/images/liquid_glass_bg_dark_1798125236155.jpg';
const BG_LIGHT = '/src/assets/images/liquid_glass_bg_light_1798125234766.jpg';
const HERO_HORIZON = '/src/assets/images/time_hero_horizon_1798125235429.jpg';
const NEWS_FALLBACK = '/src/assets/images/news_lead_editorial_1798125235164.jpg';

const STORAGE_KEYS = {
  theme: 'meridian.theme',
  pinned: 'meridian.pinnedCities',
  use24Hour: 'meridian.use24Hour',
  showSeconds: 'meridian.showSeconds',
  savedArticles: 'meridian.savedArticles',
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [now, setNow] = useState<Date>(() => new Date());
  const [offsetMinutes, setOffsetMinutes] = useState(0);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = window.localStorage.getItem(STORAGE_KEYS.theme);
    return saved === 'light' ? 'light' : 'dark';
  });

  const [use24Hour, setUse24Hour] = useState<boolean>(() =>
    loadJson<boolean>(STORAGE_KEYS.use24Hour, false)
  );
  const [showSeconds, setShowSeconds] = useState<boolean>(() =>
    loadJson<boolean>(STORAGE_KEYS.showSeconds, true)
  );

  const [pinnedIds, setPinnedIds] = useState<string[]>(() => {
    const saved = loadJson<string[]>(STORAGE_KEYS.pinned, DEFAULT_PINNED_CITY_IDS);
    const valid = Array.isArray(saved) ? saved.filter((id) => Boolean(getCityById(id))) : [];
    return valid.length > 0 ? valid : DEFAULT_PINNED_CITY_IDS;
  });

  const [selectedCityId, setSelectedCityId] = useState<string>(() => {
    const localCity = findLocalDefaultCity();
    return localCity.id;
  });

  const [isCityPickerOpen, setIsCityPickerOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Live news state
  const [newsCategory, setNewsCategory] = useState<NewsCategory>('all');
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [sourcesLoaded, setSourcesLoaded] = useState<string[]>([]);
  const [newsUpdatedAt, setNewsUpdatedAt] = useState<string | null>(null);
  const [newsLoading, setNewsLoading] = useState(true);
  const [newsError, setNewsError] = useState<string | null>(null);
  const [activeArticle, setActiveArticle] = useState<NewsArticle | null>(null);

  const [savedArticles, setSavedArticles] = useState<NewsArticle[]>(() => {
    const parsed = loadJson<NewsArticle[]>(STORAGE_KEYS.savedArticles, []);
    return Array.isArray(parsed) ? parsed : [];
  });

  const [historyDateLabel, setHistoryDateLabel] = useState('');
  const [historyEvents, setHistoryEvents] = useState<HistoricalEvent[]>([]);

  // Live 1-second clock tick
  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  // Sync Tailwind .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem(STORAGE_KEYS.theme, theme);
  }, [theme]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.pinned, JSON.stringify(pinnedIds));
  }, [pinnedIds]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.use24Hour, JSON.stringify(use24Hour));
  }, [use24Hour]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.showSeconds, JSON.stringify(showSeconds));
  }, [showSeconds]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.savedArticles, JSON.stringify(savedArticles));
  }, [savedArticles]);

  const fetchNews = useCallback(async (category: NewsCategory, refresh = false) => {
    setNewsLoading(true);
    setNewsError(null);
    try {
      const url = `/api/news?category=${encodeURIComponent(category)}${refresh ? '&refresh=1' : ''}`;
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not load global news feeds.');
      }
      setArticles(Array.isArray(data.articles) ? data.articles : []);
      setSourcesLoaded(Array.isArray(data.sourcesLoaded) ? data.sourcesLoaded : []);
      setNewsUpdatedAt(typeof data.updatedAt === 'string' ? data.updatedAt : null);
    } catch (err) {
      setNewsError(
        err instanceof Error
          ? err.message
          : 'Unable to reach live news feeds right now.'
      );
    } finally {
      setNewsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNews(newsCategory, false);
  }, [newsCategory, fetchNews]);

  useEffect(() => {
    let active = true;
    fetch('/api/on-this-day')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (typeof data.dateLabel === 'string') setHistoryDateLabel(data.dateLabel);
        if (Array.isArray(data.events)) setHistoryEvents(data.events);
      })
      .catch(() => {
        // Silently omit optional history strip if unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  const pinnedCities = useMemo<CityDefinition[]>(() => {
    return pinnedIds
      .map((id) => getCityById(id))
      .filter((city): city is CityDefinition => Boolean(city));
  }, [pinnedIds]);

  const primaryCity = useMemo<CityDefinition>(() => {
    return (
      getCityById(selectedCityId) ??
      pinnedCities[0] ??
      findLocalDefaultCity()
    );
  }, [selectedCityId, pinnedCities]);

  const effectiveDate = useMemo(() => {
    return new Date(now.getTime() + offsetMinutes * 60_000);
  }, [now, offsetMinutes]);

  const primaryParts = getClockParts(effectiveDate, primaryCity.timeZone, use24Hour, showSeconds);
  const primaryPhase = getDaylightPhase(primaryCity.lat, primaryCity.lon, effectiveDate);
  const utcParts = getClockParts(effectiveDate, 'UTC', true, false);

  const savedIds = useMemo(() => new Set(savedArticles.map((a) => a.id)), [savedArticles]);

  const handleToggleCity = (cityId: string) => {
    setPinnedIds((prev) => {
      if (prev.includes(cityId)) {
        if (prev.length <= 1) return prev;
        const next = prev.filter((id) => id !== cityId);
        if (selectedCityId === cityId) setSelectedCityId(next[0]);
        return next;
      }
      return [...prev, cityId];
    });
  };

  const handleToggleBookmark = (article: NewsArticle) => {
    setSavedArticles((prev) => {
      if (prev.some((a) => a.id === article.id)) {
        return prev.filter((a) => a.id !== article.id);
      }
      return [article, ...prev];
    });
  };

  const navItems = [
    { href: '#clocks', label: 'World Clock' },
    { href: '#daylight', label: 'Daylight Map' },
    { href: '#converter', label: 'Converter' },
    { href: '#news', label: 'Global News' },
  ];

  return (
    <div className="relative min-h-screen text-slate-900 dark:text-slate-100">
      {/* Fixed atmospheric photographic backdrop + subtle refraction orbs */}
      <div className="fixed inset-0 -z-20 overflow-hidden pointer-events-none" aria-hidden="true">
        <img
          src={theme === 'dark' ? BG_DARK : BG_LIGHT}
          alt=""
          className="w-full h-full object-cover scale-[1.03] transition-opacity duration-700"
        />
        <div
          className={`absolute inset-0 transition-colors duration-700 ${
            theme === 'dark'
              ? 'bg-gradient-to-b from-slate-950/38 via-slate-950/28 to-slate-950/65'
              : 'bg-gradient-to-b from-white/25 via-sky-50/15 to-slate-100/45'
          }`}
        />
        <div
          className="ambient-orb absolute -top-24 -left-20 w-[34rem] h-[34rem] rounded-full blur-3xl opacity-35 dark:opacity-28"
          style={{ background: theme === 'dark' ? 'radial-gradient(circle, rgba(56,189,248,0.42), transparent 68%)' : 'radial-gradient(circle, rgba(186,230,253,0.85), transparent 68%)' }}
        />
        <div
          className="ambient-orb-delayed absolute top-[40%] -right-24 w-[32rem] h-[32rem] rounded-full blur-3xl opacity-28 dark:opacity-22"
          style={{ background: theme === 'dark' ? 'radial-gradient(circle, rgba(251,191,36,0.28), transparent 70%)' : 'radial-gradient(circle, rgba(254,243,199,0.75), transparent 70%)' }}
        />
      </div>

      {/* Top Navigation Bar — strict 3-zone contract */}
      <header className="sticky top-0 z-40 liquid-glass-nav">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#top"
            className="font-display text-2xl font-medium tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            Meridian
          </a>

          {/* Zone 2: 4 single-line text links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-700 dark:text-slate-200/85" aria-label="Primary navigation">
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="hover:text-slate-950 dark:hover:text-white hover:underline underline-offset-4 decoration-1 transition-colors whitespace-nowrap shrink-0"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsCityPickerOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold liquid-glass-button cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add City
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              className="md:hidden w-10 h-10 rounded-xl flex items-center justify-center liquid-glass-pill-track text-slate-900 dark:text-white cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation sheet */}
        {mobileMenuOpen && (
          <nav className="md:hidden border-t border-slate-900/10 dark:border-white/10 px-4 py-4 flex flex-col gap-3">
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="text-sm font-medium text-slate-800 dark:text-slate-100 py-1.5"
              >
                {item.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setIsCityPickerOpen(true);
              }}
              className="mt-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold liquid-glass-button cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add City
            </button>
          </nav>
        )}
      </header>

      <main id="top" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10 sm:space-y-12">
        {/* Hero Focal Clock Section */}
        <section id="clocks" className="space-y-6 scroll-mt-24">
          <div className="liquid-glass rounded-[2rem] overflow-hidden relative">
            {/* Subtle atmospheric Earth horizon tint inside hero glass */}
            <div className="absolute inset-0 pointer-events-none opacity-20 dark:opacity-28" aria-hidden="true">
              <img
                src={HERO_HORIZON}
                alt=""
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-white/75 via-white/35 to-transparent dark:from-slate-950/85 dark:via-slate-950/45 dark:to-transparent" />
            </div>

            <div className="relative z-10 p-6 sm:p-10 lg:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-10">
              {/* Primary Digital Clock & Workspace Controls */}
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-slate-700 dark:text-slate-200/85 mb-3">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {primaryCity.city}, {primaryCity.country}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{primaryPhase}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{primaryParts.offsetLabel}</span>
                  {offsetMinutes !== 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-800 dark:text-amber-200 font-medium">Previewing offset</span>
                    </>
                  )}
                </div>

                <h1 className="font-mono text-[clamp(3rem,8vw,6.25rem)] font-medium leading-[0.95] tracking-tight tabular-nums text-slate-950 dark:text-white">
                  {primaryParts.hours}
                  <span className="opacity-55">:</span>
                  {primaryParts.minutes}
                  {showSeconds && (
                    <span className="text-[0.46em] font-normal opacity-65 ml-1.5 align-baseline">
                      {primaryParts.seconds}
                    </span>
                  )}
                  {primaryParts.period && (
                    <span className="font-sans text-[0.26em] font-semibold tracking-wide uppercase opacity-75 ml-3 align-baseline">
                      {primaryParts.period}
                    </span>
                  )}
                </h1>

                <p className="mt-4 text-base sm:text-lg text-slate-700 dark:text-slate-200/85">
                  {primaryParts.dateLabel}
                  <span className="mx-2 opacity-40" aria-hidden="true">·</span>
                  <span className="font-mono text-sm tabular-nums">UTC {utcParts.fullTime}</span>
                </p>

                {/* Workspace Toolbar (kept cleanly inside hero, not top bar) */}
                <div className="mt-8 flex flex-wrap items-center gap-2.5">
                  <div className="inline-flex items-center p-1 rounded-xl liquid-glass-pill-track">
                    <button
                      type="button"
                      onClick={() => setUse24Hour(false)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        !use24Hour
                          ? 'bg-white text-slate-900 shadow-sm dark:bg-white/95 dark:text-slate-900'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      12-hour
                    </button>
                    <button
                      type="button"
                      onClick={() => setUse24Hour(true)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        use24Hour
                          ? 'bg-white text-slate-900 shadow-sm dark:bg-white/95 dark:text-slate-900'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      24-hour
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowSeconds((prev) => !prev)}
                    className="px-3.5 py-2 rounded-xl text-xs font-medium liquid-glass-pill-track text-slate-800 dark:text-slate-100 hover:bg-white/60 dark:hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {showSeconds ? 'Hide seconds' : 'Show seconds'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium liquid-glass-pill-track text-slate-800 dark:text-slate-100 hover:bg-white/60 dark:hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
                    aria-label={theme === 'dark' ? 'Switch to daylight glass mode' : 'Switch to twilight glass mode'}
                  >
                    {theme === 'dark' ? (
                      <>
                        <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                        Daylight glass
                      </>
                    ) : (
                      <>
                        <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                        Twilight glass
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Sculptural Liquid Glass Analog Dial */}
              <div className="flex justify-center lg:justify-end">
                <AnalogGlassClock
                  hour24={primaryParts.hour24}
                  minute={primaryParts.minute}
                  second={primaryParts.second}
                  phase={primaryPhase}
                  showSeconds={showSeconds}
                />
              </div>
            </div>
          </div>

          {/* Pinned City Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {pinnedCities.map((city) => {
              const parts = getClockParts(effectiveDate, city.timeZone, use24Hour, showSeconds);
              const phase = getDaylightPhase(city.lat, city.lon, effectiveDate);
              const isSelected = city.id === primaryCity.id;

              return (
                <button
                  key={city.id}
                  type="button"
                  onClick={() => setSelectedCityId(city.id)}
                  className={`text-left rounded-2xl p-5 glass-interactive cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                    isSelected
                      ? 'liquid-glass ring-1 ring-sky-400/55 dark:ring-sky-300/45'
                      : 'liquid-glass-subtle'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="min-w-0">
                      <h3 className="font-display text-xl font-medium text-slate-900 dark:text-white truncate">
                        {city.city}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300/80 truncate">
                        {city.country} · {city.note}
                      </p>
                    </div>
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-200/85 whitespace-nowrap shrink-0">
                      {phase}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-mono text-2xl sm:text-3xl font-medium tabular-nums text-slate-950 dark:text-white">
                      {parts.fullTime}
                      {parts.period && (
                        <span className="font-sans text-xs font-semibold ml-1.5 opacity-70">
                          {parts.period}
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300/80 tabular-nums whitespace-nowrap shrink-0">
                      {parts.weekday}, {parts.shortDate}
                    </p>
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-900/8 dark:border-white/10 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300/75">
                    <span>{parts.diffFromLocalLabel}</span>
                    <span className="font-mono tabular-nums">{parts.offsetLabel}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Real-Time Solar Terminator Daylight Map */}
        <section id="daylight" className="scroll-mt-24">
          <DaylightMap
            cities={pinnedCities}
            selectedCityId={primaryCity.id}
            onSelectCity={setSelectedCityId}
            effectiveDate={effectiveDate}
            use24Hour={use24Hour}
            isOffsetActive={offsetMinutes !== 0}
          />
        </section>

        {/* Interactive Global Time Converter */}
        <section id="converter" className="scroll-mt-24">
          <TimeConverter
            cities={pinnedCities}
            selectedCityId={primaryCity.id}
            onSelectCity={setSelectedCityId}
            baseDate={now}
            offsetMinutes={offsetMinutes}
            onOffsetChange={setOffsetMinutes}
            use24Hour={use24Hour}
          />
        </section>

        {/* Live Curated Global News + On This Day Archive */}
        <NewsSection
          articles={articles}
          sourcesLoaded={sourcesLoaded}
          updatedAt={newsUpdatedAt}
          loading={newsLoading}
          error={newsError}
          category={newsCategory}
          onCategoryChange={setNewsCategory}
          onRefresh={() => fetchNews(newsCategory, true)}
          onSelectArticle={setActiveArticle}
          savedIds={savedIds}
          onToggleBookmark={handleToggleBookmark}
          savedArticles={savedArticles}
          historyDateLabel={historyDateLabel}
          historyEvents={historyEvents}
          leadFallbackImage={NEWS_FALLBACK}
        />
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 pt-4">
        <div className="border-t border-slate-900/12 dark:border-white/12 pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-300/75">
          <p className="font-display text-base font-medium text-slate-900 dark:text-white">
            Meridian
          </p>
          <p>
            Time calculated locally via IANA time zones · Headlines sourced live from BBC, NPR, NASA, Ars Technica, The Verge, Atlas Obscura, and The Guardian
          </p>
        </div>
      </footer>

      <CityPickerModal
        isOpen={isCityPickerOpen}
        onClose={() => setIsCityPickerOpen(false)}
        pinnedIds={pinnedIds}
        onToggleCity={handleToggleCity}
        currentDate={effectiveDate}
        use24Hour={use24Hour}
      />

      <ArticleReaderModal
        article={activeArticle}
        onClose={() => setActiveArticle(null)}
        isBookmarked={activeArticle ? savedIds.has(activeArticle.id) : false}
        onToggleBookmark={handleToggleBookmark}
        fallbackImage={NEWS_FALLBACK}
      />
    </div>
  );
}
