export interface FormattedClockParts {
  hours: string;
  minutes: string;
  seconds: string;
  period: string;
  hour24: number;
  minute: number;
  second: number;
  fullTime: string;
  dateLabel: string;
  shortDate: string;
  weekday: string;
  offsetLabel: string;
  diffFromLocalLabel: string;
  dayDiffLabel: string | null;
}

function getTimeZoneOffsetMinutes(date: Date, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  const roundedUtc = Math.floor(date.getTime() / 1000) * 1000;
  return Math.round((asUtc - roundedUtc) / 60_000);
}

function getDateStamp(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function formatOffsetLabel(offsetMinutes: number): string {
  if (offsetMinutes === 0) return 'UTC';
  const sign = offsetMinutes > 0 ? '+' : '−';
  const abs = Math.abs(offsetMinutes);
  const hours = Math.floor(abs / 60);
  const mins = abs % 60;
  return mins === 0 ? `UTC${sign}${hours}` : `UTC${sign}${hours}:${String(mins).padStart(2, '0')}`;
}

export function getClockParts(
  date: Date,
  timeZone: string,
  use24Hour: boolean,
  showSeconds: boolean
): FormattedClockParts {
  const hour24Parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const hour24 = Number(hour24Parts.find((p) => p.type === 'hour')?.value ?? 0);
  const minute = Number(hour24Parts.find((p) => p.type === 'minute')?.value ?? 0);
  const second = Number(hour24Parts.find((p) => p.type === 'second')?.value ?? 0);

  let displayHour = hour24;
  let period = '';
  if (!use24Hour) {
    period = hour24 >= 12 ? 'PM' : 'AM';
    displayHour = hour24 % 12 || 12;
  }

  const hours = use24Hour ? String(displayHour).padStart(2, '0') : String(displayHour);
  const minutes = String(minute).padStart(2, '0');
  const seconds = String(second).padStart(2, '0');
  const fullTime = showSeconds ? `${hours}:${minutes}:${seconds}` : `${hours}:${minutes}`;

  const dateLabel = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(date);

  const shortDate = new Intl.DateTimeFormat('en-US', {
    timeZone,
    month: 'short',
    day: 'numeric',
  }).format(date);

  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
  }).format(date);

  const targetOffset = getTimeZoneOffsetMinutes(date, timeZone);
  const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const localOffset = getTimeZoneOffsetMinutes(date, localTz);
  const diffMinutes = targetOffset - localOffset;

  let diffFromLocalLabel = 'Local time';
  if (diffMinutes !== 0) {
    const abs = Math.abs(diffMinutes);
    const hrs = Math.floor(abs / 60);
    const rem = abs % 60;
    const mag = rem === 0 ? `${hrs}h` : `${hrs}h ${rem}m`;
    diffFromLocalLabel = diffMinutes > 0 ? `+${mag} ahead` : `${mag} behind`;
  }

  const targetStamp = getDateStamp(date, timeZone);
  const localStamp = getDateStamp(date, localTz);
  let dayDiffLabel: string | null = null;
  if (targetStamp > localStamp) dayDiffLabel = 'Tomorrow';
  if (targetStamp < localStamp) dayDiffLabel = 'Yesterday';

  return {
    hours,
    minutes,
    seconds,
    period,
    hour24,
    minute,
    second,
    fullTime,
    dateLabel,
    shortDate,
    weekday,
    offsetLabel: formatOffsetLabel(targetOffset),
    diffFromLocalLabel,
    dayDiffLabel,
  };
}

export function formatRelativeTime(isoDate: string): string {
  const parsed = new Date(isoDate).getTime();
  if (Number.isNaN(parsed)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - parsed) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export function isBusinessHour(hour24: number): boolean {
  return hour24 >= 9 && hour24 < 18;
}
