import { useEffect, useMemo, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import { WORLD_CITIES } from '../data/cities';
import { getClockParts } from '../lib/time';
import { getDaylightPhase } from '../lib/solar';

interface CityPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  pinnedIds: string[];
  onToggleCity: (cityId: string) => void;
  currentDate: Date;
  use24Hour: boolean;
}

const REGIONS = ['All', 'Americas', 'Europe', 'Middle East & Africa', 'Asia-Pacific'] as const;

export function CityPickerModal({
  isOpen,
  onClose,
  pinnedIds,
  onToggleCity,
  currentDate,
  use24Hour,
}: CityPickerModalProps) {
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState<(typeof REGIONS)[number]>('All');

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return WORLD_CITIES.filter((c) => {
      if (region !== 'All' && c.region !== region) return false;
      if (!q) return true;
      return (
        c.city.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q) ||
        c.timeZone.toLowerCase().includes(q)
      );
    });
  }, [query, region]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/45 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="city-picker-title"
      onClick={onClose}
    >
      <div
        className="liquid-glass rounded-3xl w-full max-w-2xl max-h-[82vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 pt-6 pb-4 border-b border-slate-900/10 dark:border-white/10">
          <div>
            <h2 id="city-picker-title" className="font-display text-2xl font-medium text-slate-900 dark:text-white">
              Add or Remove Cities
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300/80 mt-0.5">
              {pinnedIds.length} cities pinned to your world clock
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close city picker"
            className="w-10 h-10 rounded-full flex items-center justify-center liquid-glass-pill-track text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/15 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Region Filter */}
        <div className="px-6 py-4 space-y-3 border-b border-slate-900/10 dark:border-white/10">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search city, country, or time zone..."
              autoFocus
              className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm bg-white/60 dark:bg-slate-900/50 border border-slate-900/10 dark:border-white/15 text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {REGIONS.map((item) => {
              const active = region === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setRegion(item)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10'
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable city list */}
        <div className="overflow-y-auto glass-scroll px-6 py-3 divide-y divide-slate-900/8 dark:divide-white/8">
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-600 dark:text-slate-300">
              No cities match “{query}”.
            </p>
          ) : (
            filtered.map((city) => {
              const isPinned = pinnedIds.includes(city.id);
              const isLastPinned = isPinned && pinnedIds.length === 1;
              const parts = getClockParts(currentDate, city.timeZone, use24Hour, false);
              const phase = getDaylightPhase(city.lat, city.lon, currentDate);

              return (
                <div
                  key={city.id}
                  className="py-3.5 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                        {city.city}
                      </span>
                      <span className="text-xs text-slate-600 dark:text-slate-300/80 truncate">
                        {city.country}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      {parts.offsetLabel} · {phase} · {parts.fullTime}{parts.period ? ` ${parts.period}` : ''}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isLastPinned}
                    onClick={() => onToggleCity(city.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isLastPinned
                        ? 'opacity-40 cursor-not-allowed liquid-glass-pill-track text-slate-600 dark:text-slate-300'
                        : isPinned
                          ? 'bg-sky-600/15 dark:bg-sky-400/20 text-sky-900 dark:text-sky-100 border border-sky-600/25 dark:border-sky-300/30 hover:bg-sky-600/25'
                          : 'liquid-glass-pill-track text-slate-800 dark:text-slate-100 hover:bg-white/70 dark:hover:bg-white/15'
                    }`}
                  >
                    {isPinned ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        Pinned
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        Add
                      </>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
