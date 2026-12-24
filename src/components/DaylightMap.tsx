import { useMemo, useState } from 'react';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { FeatureCollection, Geometry, Position } from 'geojson';
import worldAtlas from 'world-atlas/countries-110m.json';
import { CityDefinition } from '../types';
import {
  buildNightOverlayPath,
  getDaylightPhase,
  getSubsolarPoint,
  projectEquirectangular,
} from '../lib/solar';
import { getClockParts } from '../lib/time';

interface DaylightMapProps {
  cities: CityDefinition[];
  selectedCityId: string;
  onSelectCity: (cityId: string) => void;
  effectiveDate: Date;
  use24Hour: boolean;
  isOffsetActive: boolean;
}

const MAP_WIDTH = 960;
const MAP_HEIGHT = 480;

function ringToPath(ring: Position[]): string {
  if (ring.length === 0) return '';
  let d = '';
  let prevLon = ring[0][0];

  for (let i = 0; i < ring.length; i += 1) {
    const [lon, lat] = ring[i];
    const x = ((lon + 180) / 360) * MAP_WIDTH;
    const y = ((90 - lat) / 180) * MAP_HEIGHT;

    // Avoid horizontal wrap-around streaks across the antimeridian
    if (i === 0 || Math.abs(lon - prevLon) > 180) {
      d += `M ${x.toFixed(1)} ${y.toFixed(1)}`;
    } else {
      d += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    prevLon = lon;
  }
  return `${d} Z`;
}

function geometryToPath(geometry: Geometry | null): string {
  if (!geometry) return '';
  if (geometry.type === 'Polygon') {
    return geometry.coordinates.map(ringToPath).join(' ');
  }
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates
      .map((poly) => poly.map(ringToPath).join(' '))
      .join(' ');
  }
  return '';
}

export function DaylightMap({
  cities,
  selectedCityId,
  onSelectCity,
  effectiveDate,
  use24Hour,
  isOffsetActive,
}: DaylightMapProps) {
  const [hoveredCityId, setHoveredCityId] = useState<string | null>(null);

  const countryPaths = useMemo(() => {
    const topo = worldAtlas as unknown as Topology<{ countries: GeometryCollection }>;
    const geo = feature(topo, topo.objects.countries) as unknown as FeatureCollection;
    return geo.features
      .map((f, idx) => ({
        id: String(f.id ?? idx),
        d: geometryToPath(f.geometry),
      }))
      .filter((item) => item.d.length > 0);
  }, []);

  // Recompute solar terminator smoothly each minute
  const minuteBucket = Math.floor(effectiveDate.getTime() / 60_000);
  const { nightPath, subsolar } = useMemo(() => {
    const snapDate = new Date(minuteBucket * 60_000);
    return {
      nightPath: buildNightOverlayPath(snapDate, MAP_WIDTH, MAP_HEIGHT),
      subsolar: getSubsolarPoint(snapDate),
    };
  }, [minuteBucket]);

  const sunPoint = projectEquirectangular(subsolar.lat, subsolar.lon, MAP_WIDTH, MAP_HEIGHT);

  const activeCityId = hoveredCityId ?? selectedCityId;
  const activeCity = cities.find((c) => c.id === activeCityId) ?? cities[0];
  const activeParts = activeCity
    ? getClockParts(effectiveDate, activeCity.timeZone, use24Hour, false)
    : null;
  const activePhase = activeCity
    ? getDaylightPhase(activeCity.lat, activeCity.lon, effectiveDate)
    : 'Day';

  const meridians = [-120, -60, 0, 60, 120];
  const parallels = [-60, -30, 0, 30, 60];

  return (
    <div className="liquid-glass rounded-3xl p-5 sm:p-7 overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-5">
        <div>
          <p className="text-xs font-medium tracking-wide text-slate-600 dark:text-slate-300/80 mb-1">
            Solar Terminator · {isOffsetActive ? 'Preview Time' : 'Live UTC'}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-slate-900 dark:text-white text-balance">
            Global Daylight Horizon
          </h2>
        </div>

        {activeCity && activeParts && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-700 dark:text-slate-200">
            <span className="font-semibold text-slate-900 dark:text-white">
              {activeCity.city}
            </span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="font-mono tabular-nums">
              {activeParts.fullTime}{activeParts.period ? ` ${activeParts.period}` : ''}
            </span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span>{activePhase}</span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
              {activeParts.offsetLabel}
            </span>
          </div>
        )}
      </div>

      {/* Equirectangular live map viewport */}
      <div className="relative rounded-2xl overflow-hidden border border-slate-900/10 dark:border-white/15 bg-gradient-to-b from-sky-200/45 via-sky-100/30 to-blue-200/35 dark:from-slate-900/65 dark:via-sky-950/55 dark:to-slate-950/75">
        <svg
          viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
          className="w-full h-auto block"
          role="img"
          aria-label="World map showing real-time sunlight and nighttime regions with pinned cities"
        >
          <defs>
            <linearGradient id="nightFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(6, 16, 36, 0.56)" />
              <stop offset="100%" stopColor="rgba(6, 16, 36, 0.68)" />
            </linearGradient>
            <radialGradient id="sunGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(253, 224, 71, 0.55)" />
              <stop offset="45%" stopColor="rgba(251, 191, 36, 0.16)" />
              <stop offset="100%" stopColor="rgba(251, 191, 36, 0)" />
            </radialGradient>
            <filter id="terminatorBlur" x="-5%" y="-5%" width="110%" height="110%">
              <feGaussianBlur stdDeviation="4" />
            </filter>
          </defs>

          {/* Subtle graticule lines */}
          {meridians.map((lon) => {
            const x = ((lon + 180) / 360) * MAP_WIDTH;
            return (
              <line
                key={`m-${lon}`}
                x1={x}
                y1={0}
                x2={x}
                y2={MAP_HEIGHT}
                stroke="currentColor"
                strokeOpacity={lon === 0 ? 0.18 : 0.08}
                strokeWidth={lon === 0 ? 1 : 0.7}
                strokeDasharray={lon === 0 ? '4 4' : undefined}
              />
            );
          })}
          {parallels.map((lat) => {
            const y = ((90 - lat) / 180) * MAP_HEIGHT;
            return (
              <line
                key={`p-${lat}`}
                x1={0}
                y1={y}
                x2={MAP_WIDTH}
                y2={y}
                stroke="currentColor"
                strokeOpacity={lat === 0 ? 0.18 : 0.08}
                strokeWidth={lat === 0 ? 1 : 0.7}
              />
            );
          })}

          {/* World continents from world-atlas */}
          <g className="text-slate-700/20 dark:text-sky-100/18">
            {countryPaths.map((country) => (
              <path
                key={country.id}
                d={country.d}
                fill="currentColor"
                stroke="rgba(148, 163, 184, 0.28)"
                strokeWidth="0.6"
              />
            ))}
          </g>

          {/* Real-time night terminator shadow */}
          <path
            d={nightPath}
            fill="url(#nightFill)"
            filter="url(#terminatorBlur)"
          />

          {/* Subsolar point (direct overhead sun) */}
          <g transform={`translate(${sunPoint.x.toFixed(1)}, ${sunPoint.y.toFixed(1)})`}>
            <circle r="44" fill="url(#sunGlow)" />
            <circle r="5" fill="#fde047" fillOpacity="0.92" />
            <circle r="9" fill="none" stroke="#fef08a" strokeOpacity="0.55" strokeWidth="1" />
          </g>

          {/* Pinned city markers */}
          {cities.map((city) => {
            const pos = projectEquirectangular(city.lat, city.lon, MAP_WIDTH, MAP_HEIGHT);
            const isSelected = city.id === selectedCityId;
            const isHovered = city.id === hoveredCityId;
            const phase = getDaylightPhase(city.lat, city.lon, effectiveDate);
            const parts = getClockParts(effectiveDate, city.timeZone, use24Hour, false);
            const fill =
              phase === 'Day'
                ? '#38bdf8'
                : phase === 'Night'
                  ? '#e2e8f0'
                  : '#fbbf24';
            const labelOnLeft = pos.x > MAP_WIDTH - 130;

            return (
              <g
                key={city.id}
                transform={`translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})`}
                className="cursor-pointer focus:outline-none"
                role="button"
                tabIndex={0}
                aria-label={`Select ${city.city}, ${parts.fullTime}${parts.period ? ` ${parts.period}` : ''}, ${phase}`}
                onClick={() => onSelectCity(city.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectCity(city.id);
                  }
                }}
                onMouseEnter={() => setHoveredCityId(city.id)}
                onMouseLeave={() => setHoveredCityId(null)}
                onFocus={() => setHoveredCityId(city.id)}
                onBlur={() => setHoveredCityId(null)}
              >
                {/* Generous invisible hit area */}
                <circle r="14" fill="transparent" />

                {(isSelected || isHovered) && (
                  <circle
                    r="11"
                    fill="none"
                    stroke={fill}
                    strokeOpacity="0.65"
                    strokeWidth="1.5"
                  />
                )}

                <circle
                  r={isSelected ? 5.2 : 4}
                  fill={fill}
                  stroke="rgba(15, 23, 42, 0.75)"
                  strokeWidth="1.2"
                />

                {/* Quiet inline city label */}
                <text
                  x={labelOnLeft ? -10 : 10}
                  y={4}
                  textAnchor={labelOnLeft ? 'end' : 'start'}
                  className="text-[11px] font-medium select-none"
                  fill={isSelected || isHovered ? '#ffffff' : 'rgba(241, 245, 249, 0.85)'}
                  style={{ paintOrder: 'stroke', stroke: 'rgba(10, 18, 34, 0.75)', strokeWidth: 3 }}
                >
                  {city.city}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Unboxed legend line */}
      <div className="flex flex-wrap items-center justify-between gap-3 mt-4 text-xs text-slate-600 dark:text-slate-300/80">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-sky-400" aria-hidden="true" />
            Daylight city
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-400" aria-hidden="true" />
            Dawn or dusk
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-slate-200 border border-slate-500/40" aria-hidden="true" />
            Nighttime
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-yellow-300" aria-hidden="true" />
            Overhead sun ({subsolar.lat >= 0 ? `${subsolar.lat.toFixed(1)}°N` : `${Math.abs(subsolar.lat).toFixed(1)}°S`})
          </span>
        </div>
        <span>Click any city pin to focus the main clock</span>
      </div>
    </div>
  );
}
