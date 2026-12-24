import { useMemo, useState } from 'react';
import { ArrowUpRight, Bookmark, RefreshCw, Search } from 'lucide-react';
import { HistoricalEvent, NewsArticle, NewsCategory } from '../types';
import { formatRelativeTime } from '../lib/time';

interface NewsSectionProps {
  articles: NewsArticle[];
  sourcesLoaded: string[];
  updatedAt: string | null;
  loading: boolean;
  error: string | null;
  category: NewsCategory;
  onCategoryChange: (category: NewsCategory) => void;
  onRefresh: () => void;
  onSelectArticle: (article: NewsArticle) => void;
  savedIds: Set<string>;
  onToggleBookmark: (article: NewsArticle) => void;
  savedArticles: NewsArticle[];
  historyDateLabel: string;
  historyEvents: HistoricalEvent[];
  leadFallbackImage: string;
}

const CATEGORIES: Array<{ id: NewsCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'world', label: 'World' },
  { id: 'science', label: 'Science' },
  { id: 'technology', label: 'Technology' },
  { id: 'curiosity', label: 'Curiosity' },
];

const CATEGORY_LABELS: Record<NewsArticle['category'], string> = {
  world: 'World',
  science: 'Science',
  technology: 'Technology',
  curiosity: 'Curiosity',
};

function SafeThumbnail({
  src,
  alt,
  fallback,
  className,
}: {
  src: string | null;
  alt: string;
  fallback: string;
  className: string;
}) {
  const [failed, setFailed] = useState(false);
  const resolved = src && !failed ? src : fallback;

  return (
    <img
      src={resolved}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function NewsSection({
  articles,
  sourcesLoaded,
  updatedAt,
  loading,
  error,
  category,
  onCategoryChange,
  onRefresh,
  onSelectArticle,
  savedIds,
  onToggleBookmark,
  savedArticles,
  historyDateLabel,
  historyEvents,
  leadFallbackImage,
}: NewsSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [showSavedOnly, setShowSavedOnly] = useState(false);

  const visibleArticles = useMemo(() => {
    const base = showSavedOnly ? savedArticles : articles;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.source.toLowerCase().includes(q)
    );
  }, [articles, savedArticles, searchQuery, showSavedOnly]);

  const lead = visibleArticles[0] ?? null;
  const secondary = visibleArticles.slice(1, 4);
  const archive = visibleArticles.slice(4, 16);

  const updatedLabel = useMemo(() => {
    if (!updatedAt) return null;
    const dt = new Date(updatedAt);
    if (Number.isNaN(dt.getTime())) return null;
    return new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    }).format(dt);
  }, [updatedAt]);

  return (
    <section id="news" className="space-y-8 scroll-mt-24">
      {/* Section Header & Controls */}
      <div className="liquid-glass rounded-3xl p-5 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5 mb-6">
          <div>
            <p className="text-xs font-medium tracking-wide text-slate-600 dark:text-slate-300/80 mb-1">
              Global Edition
              {sourcesLoaded.length > 0 ? ` · ${sourcesLoaded.length} live feeds` : ''}
              {updatedLabel ? ` · Updated ${updatedLabel}` : ''}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-slate-900 dark:text-white text-balance">
              Interesting Dispatches Worldwide
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:flex-none sm:w-56">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter headlines..."
                aria-label="Filter news headlines"
                className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-white/55 dark:bg-slate-900/45 border border-slate-900/10 dark:border-white/15 text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
            </div>

            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium liquid-glass-pill-track text-slate-800 dark:text-slate-100 hover:bg-white/60 dark:hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh
            </button>
          </div>
        </div>

        {/* Filter Segmented Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-6 mb-6 border-b border-slate-900/10 dark:border-white/10">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl liquid-glass-pill-track">
            {CATEGORIES.map((item) => {
              const active = !showSavedOnly && category === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setShowSavedOnly(false);
                    onCategoryChange(item.id);
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-white/95 dark:text-slate-900'
                      : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowSavedOnly((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              showSavedOnly
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'liquid-glass-pill-track text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/15'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${showSavedOnly ? 'fill-current' : ''}`} aria-hidden="true" />
            Saved ({savedArticles.length})
          </button>
        </div>

        {/* Loading State */}
        {loading && articles.length === 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse">
            <div className="lg:col-span-7 rounded-2xl bg-slate-900/10 dark:bg-white/8 h-80" />
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-2xl bg-slate-900/10 dark:bg-white/8 h-24" />
              <div className="rounded-2xl bg-slate-900/10 dark:bg-white/8 h-24" />
              <div className="rounded-2xl bg-slate-900/10 dark:bg-white/8 h-24" />
            </div>
          </div>
        )}

        {/* Error State */}
        {!loading && error && articles.length === 0 && (
          <div className="py-12 text-center">
            <p className="font-display text-xl text-slate-900 dark:text-white mb-2">
              Live feeds are temporarily unreachable
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto mb-5">
              {error}
            </p>
            <button
              type="button"
              onClick={onRefresh}
              className="px-5 py-2.5 rounded-xl text-sm font-medium liquid-glass-button cursor-pointer"
            >
              Try again
            </button>
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && visibleArticles.length === 0 && (
          <div className="py-12 text-center">
            <p className="font-display text-xl text-slate-900 dark:text-white mb-2">
              {showSavedOnly ? 'No saved stories yet' : 'No matching headlines'}
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto mb-5">
              {showSavedOnly
                ? 'Select the bookmark icon on any story to keep it here for later reading.'
                : 'Try clearing your search or choosing another news category.'}
            </p>
            {(searchQuery || showSavedOnly) && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setShowSavedOnly(false);
                }}
                className="px-5 py-2.5 rounded-xl text-sm font-medium liquid-glass-pill-track text-slate-900 dark:text-white cursor-pointer"
              >
                Show all news
              </button>
            )}
          </div>
        )}

        {/* 3-Tier Editorial Layout */}
        {visibleArticles.length > 0 && (
          <div className="space-y-8">
            {/* Tier 1 + Tier 2 split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {lead && (
                <article
                  onClick={() => onSelectArticle(lead)}
                  className="lg:col-span-7 group relative rounded-2xl overflow-hidden cursor-pointer border border-white/25 dark:border-white/15 bg-slate-900 min-h-[340px] flex flex-col justify-end"
                >
                  <SafeThumbnail
                    src={lead.imageUrl}
                    alt={lead.title}
                    fallback={leadFallbackImage}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/15" />

                  <div className="relative z-10 p-6 sm:p-8">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-200/90 mb-2.5">
                      <span className="font-semibold text-white">{lead.source}</span>
                      <span aria-hidden="true">·</span>
                      <span>{CATEGORY_LABELS[lead.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatRelativeTime(lead.publishedAt)}</span>
                    </div>

                    <h3 className="font-display text-2xl sm:text-3xl font-medium leading-tight text-white text-balance mb-3">
                      {lead.title}
                    </h3>

                    <p className="text-sm leading-relaxed text-slate-200/90 line-clamp-2 max-w-xl mb-4">
                      {lead.summary}
                    </p>

                    <div className="flex items-center justify-between gap-4">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-200 group-hover:text-white transition-colors">
                        Preview story
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                      <button
                        type="button"
                        aria-label={savedIds.has(lead.id) ? 'Remove bookmark' : 'Save story'}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleBookmark(lead);
                        }}
                        className="p-2 rounded-full bg-white/15 backdrop-blur-md text-white hover:bg-white/25 transition-colors cursor-pointer"
                      >
                        <Bookmark className={`w-4 h-4 ${savedIds.has(lead.id) ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                  </div>
                </article>
              )}

              {/* Tier 2: Secondary Features */}
              <div className="lg:col-span-5 flex flex-col divide-y divide-slate-900/10 dark:divide-white/10">
                {secondary.map((article) => {
                  const bookmarked = savedIds.has(article.id);
                  return (
                    <article
                      key={article.id}
                      onClick={() => onSelectArticle(article)}
                      className="group flex-1 py-4 first:pt-0 last:pb-0 flex flex-col justify-between cursor-pointer"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <p className="text-xs text-slate-600 dark:text-slate-300/80 truncate">
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {article.source}
                            </span>
                            {' · '}
                            {CATEGORY_LABELS[article.category]}
                            {' · '}
                            <span className="tabular-nums">{formatRelativeTime(article.publishedAt)}</span>
                          </p>
                          <button
                            type="button"
                            aria-label={bookmarked ? 'Remove bookmark' : 'Save story'}
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleBookmark(article);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer shrink-0"
                          >
                            <Bookmark className={`w-3.5 h-3.5 ${bookmarked ? 'fill-current text-sky-600 dark:text-sky-300' : ''}`} />
                          </button>
                        </div>

                        <h3 className="font-display text-lg font-medium leading-snug text-slate-900 dark:text-white group-hover:text-sky-700 dark:group-hover:text-sky-200 transition-colors text-balance mb-1.5">
                          {article.title}
                        </h3>

                        <p className="text-sm text-slate-600 dark:text-slate-300/80 line-clamp-2">
                          {article.summary}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>

            {/* Tier 3: Dispatch Archive List */}
            {archive.length > 0 && (
              <div className="pt-6 border-t border-slate-900/10 dark:border-white/10">
                <p className="text-xs font-medium tracking-wide text-slate-600 dark:text-slate-300/80 mb-3">
                  Latest Dispatches
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 divide-y divide-slate-900/8 dark:divide-white/8">
                  {archive.map((article) => {
                    const bookmarked = savedIds.has(article.id);
                    return (
                      <div
                        key={article.id}
                        onClick={() => onSelectArticle(article)}
                        className="group py-3.5 flex items-start justify-between gap-4 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <h4 className="text-sm font-medium leading-snug text-slate-900 dark:text-white group-hover:text-sky-700 dark:group-hover:text-sky-200 transition-colors mb-1">
                            {article.title}
                          </h4>
                          <p className="text-xs text-slate-600 dark:text-slate-300/75 tabular-nums">
                            {article.source} · {CATEGORY_LABELS[article.category]} · {formatRelativeTime(article.publishedAt)}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label={bookmarked ? 'Remove bookmark' : 'Save story'}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleBookmark(article);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors shrink-0 cursor-pointer"
                        >
                          <Bookmark className={`w-3.5 h-3.5 ${bookmarked ? 'fill-current text-sky-600 dark:text-sky-300' : ''}`} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Real Wikipedia "On This Day" Curiosity Companion */}
      {historyEvents.length > 0 && (
        <div className="liquid-glass-subtle rounded-3xl p-5 sm:p-7">
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 mb-5">
            <h3 className="font-display text-2xl font-medium text-slate-900 dark:text-white">
              This Day in World History
            </h3>
            <span className="text-xs text-slate-600 dark:text-slate-300/80 tabular-nums">
              {historyDateLabel} · UTC Archive
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {historyEvents.slice(0, 6).map((evt, index) => (
              <a
                key={`${evt.year}-${index}`}
                href={evt.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col justify-between pt-3 border-t border-slate-900/12 dark:border-white/12 hover:border-sky-500/60 transition-colors"
              >
                <div>
                  <span className="font-mono text-sm font-medium tabular-nums text-sky-800 dark:text-sky-200">
                    {evt.year}
                  </span>
                  <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200/85 mt-1.5 group-hover:text-slate-950 dark:group-hover:text-white transition-colors">
                    {evt.text}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 mt-3 group-hover:text-sky-700 dark:group-hover:text-sky-200 transition-colors">
                  {evt.title}
                  <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                </span>
              </a>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
