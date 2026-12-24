import { useEffect, useState } from 'react';
import { ArrowUpRight, Bookmark, X } from 'lucide-react';
import { NewsArticle } from '../types';
import { formatRelativeTime } from '../lib/time';

interface ArticleReaderModalProps {
  article: NewsArticle | null;
  onClose: () => void;
  isBookmarked: boolean;
  onToggleBookmark: (article: NewsArticle) => void;
  fallbackImage: string;
}

const CATEGORY_LABELS: Record<NewsArticle['category'], string> = {
  world: 'World',
  science: 'Science',
  technology: 'Technology',
  curiosity: 'Curiosity',
};

export function ArticleReaderModal({
  article,
  onClose,
  isBookmarked,
  onToggleBookmark,
  fallbackImage,
}: ArticleReaderModalProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [article?.id]);

  useEffect(() => {
    if (!article) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [article, onClose]);

  if (!article) return null;

  const displayImage = article.imageUrl && !imgFailed ? article.imageUrl : fallbackImage;
  const pubDate = new Date(article.publishedAt);
  const formattedDate = Number.isNaN(pubDate.getTime())
    ? ''
    : new Intl.DateTimeFormat('en-US', {
        month: 'long',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }).format(pubDate);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/55 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="article-reader-title"
      onClick={onClose}
    >
      <div
        className="liquid-glass rounded-3xl w-full max-w-2xl max-h-[86vh] overflow-y-auto glass-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative aspect-[16/9] w-full overflow-hidden rounded-t-3xl bg-slate-900">
          <img
            src={displayImage}
            alt={article.title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-slate-950/20" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close article preview"
            className="absolute top-4 right-4 w-10 h-10 rounded-full flex items-center justify-center bg-slate-950/55 backdrop-blur-md border border-white/25 text-white hover:bg-slate-950/75 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-300/85 mb-3">
            <span className="font-semibold text-slate-900 dark:text-white">{article.source}</span>
            <span aria-hidden="true">·</span>
            <span>{CATEGORY_LABELS[article.category]}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatRelativeTime(article.publishedAt)}</span>
            {formattedDate && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formattedDate}</span>
              </>
            )}
          </div>

          <h2
            id="article-reader-title"
            className="font-display text-2xl sm:text-3xl font-medium leading-tight tracking-tight text-slate-900 dark:text-white text-balance mb-4"
          >
            {article.title}
          </h2>

          <p className="text-base leading-relaxed text-slate-700 dark:text-slate-200/90 max-w-[65ch] mb-8">
            {article.summary || 'Open the original publication to read the full report and accompanying visuals.'}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-5 border-t border-slate-900/10 dark:border-white/10">
            <button
              type="button"
              onClick={() => onToggleBookmark(article)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium liquid-glass-pill-track text-slate-800 dark:text-slate-100 hover:bg-white/60 dark:hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} aria-hidden="true" />
              {isBookmarked ? 'Saved' : 'Save story'}
            </button>

            <a
              href={article.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold liquid-glass-button whitespace-nowrap shrink-0"
            >
              Read at {article.source}
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
