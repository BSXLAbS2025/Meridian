import { RotateCcw } from 'lucide-react';
import { CityDefinition } from '../types';
import { getClockParts, isBusinessHour } from '../lib/time';
import { getDaylightPhase } from '../lib/solar';

interface TimeConverterProps {
  cities: CityDefinition[];
  selectedCityId: string;
  onSelectCity: (cityId: string) => void;
  baseDate: Date;
  offsetMinutes: number;
  onOffsetChange: (minutes: number) => void;
  use24Hour: boolean;
}

export function TimeConverter({
  cities,
  selectedCityId,
  onSelectCity,
  baseDate,
  offsetMinutes,
  onOffsetChange,
  use24Hour,
}: TimeConverterProps) {
  const effectiveDate = new Date(baseDate.getTime() + offsetMinutes * 60_000);
  const isLive = offsetMinutes === 0;

  const formatDelta = (mins: number): string => {
    if (mins === 0) return 'Live now';
    const sign = mins > 0 ? '+' : '−';
    const abs = Math.abs(mins);
    const hrs = Math.floor(abs / 60);
    const rem = abs % 60;
    if (rem === 0) return `${sign}${hrs}h`;
    return `${sign}${hrs}h ${rem}m`;
  };

  // Compute how many pinned cities are currently in typical working hours (09:00–18:00)
  const workingCount = cities.filter((city) => {
    const parts = getClockParts(effectiveDate, city.timeZone, true, false);
    return isBusinessHour(parts.hour24);
  }).length;

  return (
    <div className="liquid-glass rounded-3xl p-5 sm:p-7">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-medium tracking-wide text-slate-600 dark:text-slate-300/80 mb-1">
            Interactive Converter · {workingCount} of {cities.length} cities in business hours
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-slate-900 dark:text-white text-balance">
            Compare Hours Across Cities
          </h2>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="font-mono text-sm tabular-nums text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0">
            {formatDelta(offsetMinutes)}
          </span>
          <button
            type="button"
            onClick={() => onOffsetChange(0)}
            disabled={isLive}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              isLive
                ? 'opacity-45 cursor-not-allowed liquid-glass-pill-track text-slate-600 dark:text-slate-300'
                : 'liquid-glass-button'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset to Live
          </button>
        </div>
      </div>

      {/* Master time scrubber */}
      <div className="mb-7">
        <label htmlFor="global-time-scrubber" className="sr-only">
          Adjust global time offset in minutes
        </label>
        <input
          id="global-time-scrubber"
          type="range"
          min={-720}
          max={1440}
          step={15}
          value={offsetMinutes}
          onChange={(e) => onOffsetChange(Number(e.target.value))}
          className="glass-scrubber w-full"
        />
        <div className="flex justify-between mt-2 font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300/75">
          <span>−12h</span>
          <span>−6h</span>
          <button
            type="button"
            onClick={() => onOffsetChange(0)}
            className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            Now
          </button>
          <span>+6h</span>
          <span>+12h</span>
          <span>+18h</span>
          <span>+24h</span>
        </div>
      </div>

      {/* Hairline-divided city alignment list */}
      <div className="divide-y divide-slate-900/10 dark:divide-white/10">
        {cities.map((city) => {
          const parts = getClockParts(effectiveDate, city.timeZone, use24Hour, false);
          const phase = getDaylightPhase(city.lat, city.lon, effectiveDate);
          const working = isBusinessHour(parts.hour24);
          const isSelected = city.id === selectedCityId;

          // Build a 24-hour tonal bar starting at midnight local time with current-hour marker
          const markerPercent = ((parts.hour24 + parts.minute / 60) / 24) * 100;

          return (
            <button
              key={city.id}
              type="button"
              onClick={() => onSelectCity(city.id)}
              className={`w-full text-left py-4 px-2 sm:px-3 transition-colors rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                isSelected
                  ? 'bg-sky-500/10 dark:bg-white/[0.06]'
                  : 'hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.04]'
              }`}
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4 items-center">
                {/* City details */}
                <div className="lg:col-span-3 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm sm:text-base text-slate-900 dark:text-white truncate">
                      {city.city}
                    </span>
                    {parts.dayDiffLabel && (
                      <span className="text-xs text-amber-700 dark:text-amber-300 whitespace-nowrap shrink-0">
                        · {parts.dayDiffLabel}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300/75 truncate">
                    {parts.offsetLabel} · {parts.diffFromLocalLabel}
                  </p>
                </div>

                {/* 24h daylight ribbon */}
                <div className="lg:col-span-6">
                  <div
                    className="relative h-6 rounded-lg overflow-hidden border border-slate-900/10 dark:border-white/10"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(15,23,42,0.58) 0%, rgba(15,23,42,0.45) 22%, rgba(251,191,36,0.38) 30%, rgba(56,189,248,0.44) 42%, rgba(14,165,233,0.48) 58%, rgba(251,146,60,0.38) 76%, rgba(15,23,42,0.48) 85%, rgba(15,23,42,0.6) 100%)',
                    }}
                  >
                    {/* Subtle business hour window highlight (9:00–18:00) */}
                    <div
                      className="absolute top-0 bottom-0 border-x border-white/35 bg-white/15"
                      style={{ left: '37.5%', width: '37.5%' }}
                    />
                    {/* Active hour indicator line */}
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)]"
                      style={{ left: `${markerPercent}%` }}
                    />
                  </div>
                  <div className="flex justify-between mt-1 font-mono text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
                    <span>00</span>
                    <span>06</span>
                    <span>12</span>
                    <span>18</span>
                    <span>24</span>
                  </div>
                </div>

                {/* Converted clock readout */}
                <div className="lg:col-span-3 flex items-baseline lg:justify-end gap-2">
                  <span className="font-mono text-lg sm:text-xl font-medium tabular-nums text-slate-900 dark:text-white whitespace-nowrap shrink-0">
                    {parts.fullTime}
                    {parts.period ? (
                      <span className="text-xs ml-1 text-slate-600 dark:text-slate-300">
                        {parts.period}
                      </span>
                    ) : null}
                  </span>
                  <span className="text-xs text-slate-600 dark:text-slate-300/80 whitespace-nowrap shrink-0">
                    · {working ? 'Open' : phase}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
