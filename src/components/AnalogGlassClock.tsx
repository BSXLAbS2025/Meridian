import { DaylightPhase } from '../types';

interface AnalogGlassClockProps {
  hour24: number;
  minute: number;
  second: number;
  phase: DaylightPhase;
  showSeconds: boolean;
}

export function AnalogGlassClock({
  hour24,
  minute,
  second,
  phase,
  showSeconds,
}: AnalogGlassClockProps) {
  const secondAngle = second * 6;
  const minuteAngle = minute * 6 + second * 0.1;
  const hourAngle = ((hour24 % 12) * 30) + minute * 0.5;

  const isDaylike = phase === 'Day' || phase === 'Dawn';

  const ticks = Array.from({ length: 60 }, (_, i) => i);

  return (
    <div
      className="relative w-52 h-52 sm:w-60 sm:h-60 rounded-full shrink-0 select-none flex items-center justify-center"
      aria-hidden="true"
    >
      {/* Outer optical glass bezel */}
      <div
        className={`absolute inset-0 rounded-full border backdrop-blur-2xl transition-colors duration-500 ${
          isDaylike
            ? 'bg-gradient-to-br from-white/55 via-white/25 to-sky-100/20 border-white/70 dark:from-white/18 dark:via-white/8 dark:to-sky-200/8 dark:border-white/25'
            : 'bg-gradient-to-br from-white/18 via-slate-900/25 to-slate-950/35 border-white/30 dark:from-white/14 dark:via-slate-900/40 dark:to-indigo-950/35 dark:border-white/20'
        }`}
        style={{
          boxShadow:
            'inset 0 2px 4px rgba(255,255,255,0.45), inset 0 -10px 24px rgba(0,0,0,0.12), 0 24px 48px -20px rgba(0,0,0,0.42)',
        }}
      />

      {/* Subtle diagonal specular lens glint */}
      <div
        className="absolute inset-2 rounded-full pointer-events-none"
        style={{
          background:
            'linear-gradient(135deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.04) 38%, rgba(255,255,255,0) 62%, rgba(255,255,255,0.09) 100%)',
        }}
      />

      <svg viewBox="0 0 220 220" className="relative w-full h-full">
        {/* Subtle inner ring */}
        <circle
          cx="110"
          cy="110"
          r="94"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.1"
          strokeWidth="0.75"
        />

        {/* Minute and hour indices */}
        {ticks.map((i) => {
          const isHour = i % 5 === 0;
          const isCardinal = i % 15 === 0;
          const angle = (i * 6 * Math.PI) / 180;
          const rOuter = 91;
          const rInner = isCardinal ? 77 : isHour ? 82 : 87;
          const x1 = 110 + rInner * Math.sin(angle);
          const y1 = 110 - rInner * Math.cos(angle);
          const x2 = 110 + rOuter * Math.sin(angle);
          const y2 = 110 - rOuter * Math.cos(angle);
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="currentColor"
              strokeWidth={isCardinal ? 2.2 : isHour ? 1.5 : 0.75}
              strokeLinecap="round"
              strokeOpacity={isCardinal ? 0.85 : isHour ? 0.55 : 0.22}
            />
          );
        })}

        {/* Hour hand */}
        <g transform={`rotate(${hourAngle} 110 110)`}>
          <line
            x1="110"
            y1="122"
            x2="110"
            y2="58"
            stroke="currentColor"
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeOpacity="0.92"
          />
        </g>

        {/* Minute hand */}
        <g transform={`rotate(${minuteAngle} 110 110)`}>
          <line
            x1="110"
            y1="124"
            x2="110"
            y2="34"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeOpacity="0.86"
          />
        </g>

        {/* Second hand */}
        {showSeconds && (
          <g transform={`rotate(${secondAngle} 110 110)`}>
            <line
              x1="110"
              y1="130"
              x2="110"
              y2="28"
              stroke={phase === 'Dusk' || phase === 'Dawn' ? '#f59e0b' : '#38bdf8'}
              strokeWidth="1.25"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Center optical jewel pivot */}
        <circle cx="110" cy="110" r="5" className="fill-white dark:fill-slate-100" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1" />
        <circle cx="110" cy="110" r="2" fill={phase === 'Dusk' || phase === 'Dawn' ? '#f59e0b' : '#0284c7'} />
      </svg>
    </div>
  );
}
