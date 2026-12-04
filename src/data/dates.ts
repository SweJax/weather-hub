// Date helpers built on 'YYYY-MM-DD' day keys.
// Day keys are computed in the station's time zone; arithmetic on keys is done in UTC,
// which makes it immune to daylight-saving changes.

export type DayKey = string; // 'YYYY-MM-DD'

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function dayFormatter(tz: string) {
  let f = fmtCache.get(tz);
  if (!f) {
    // sv-SE formats dates as YYYY-MM-DD
    f = new Intl.DateTimeFormat('sv-SE', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' });
    fmtCache.set(tz, f);
  }
  return f;
}

/** Unix seconds -> day key in the given time zone. */
export function keyFromTs(tsSec: number, tz: string): DayKey {
  return dayFormatter(tz).format(new Date(tsSec * 1000));
}

export function todayKey(tz: string, now = Date.now()): DayKey {
  return keyFromTs(now / 1000, tz);
}

function toUtc(key: DayKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUtc(d: Date): DayKey {
  return d.toISOString().slice(0, 10);
}

export function addDays(key: DayKey, n: number): DayKey {
  const d = toUtc(key);
  d.setUTCDate(d.getUTCDate() + n);
  return fromUtc(d);
}

/** Monday of the week containing key (Swedish weeks start on Monday). */
export function weekStart(key: DayKey): DayKey {
  const dow = (toUtc(key).getUTCDay() + 6) % 7; // 0 = Monday
  return addDays(key, -dow);
}

export function monthStart(key: DayKey): DayKey {
  return key.slice(0, 8) + '01';
}

export function yearStart(key: DayKey): DayKey {
  return key.slice(0, 4) + '-01-01';
}

/** Last day of the month before the month containing key. */
export function prevMonthEnd(key: DayKey): DayKey {
  return addDays(monthStart(key), -1);
}

export function daysInMonth(year: number, month1: number): number {
  return new Date(Date.UTC(year, month1, 0)).getUTCDate();
}

/** Same calendar date one year earlier (29 Feb -> 28 Feb). */
export function sameDateLastYear(key: DayKey): DayKey {
  const y = Number(key.slice(0, 4)) - 1;
  const m = Number(key.slice(5, 7));
  const d = Math.min(Number(key.slice(8, 10)), daysInMonth(y, m));
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** ISO 8601 week number (used in Sweden). */
export function isoWeek(key: DayKey): number {
  const d = toUtc(key);
  const dow = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dow + 3); // Thursday of this week
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const fdow = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - fdow + 3);
  return 1 + Math.round((d.getTime() - firstThursday.getTime()) / (7 * 86400000));
}

/** Unix seconds of local midnight at the start of key in tz (approx. via offset lookup). */
export function startOfDayTs(key: DayKey, tz: string): number {
  const utcMidnight = toUtc(key).getTime();
  // Offset of tz at that moment: format the UTC instant in tz and compare.
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(new Date(utcMidnight));
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const asIfUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
  const offset = asIfUtc - utcMidnight;
  return Math.floor((utcMidnight - offset) / 1000);
}

export function compareKeys(a: DayKey, b: DayKey) {
  return a < b ? -1 : a > b ? 1 : 0;
}
