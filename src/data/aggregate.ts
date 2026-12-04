// Pure functions that turn daily series into the numbers shown on screen.
import {
  type DayKey, addDays, weekStart, monthStart, yearStart, prevMonthEnd, sameDateLastYear, daysInMonth,
} from './dates';

/** One value per day, keyed 'YYYY-MM-DD'. Missing day = no data. */
export type Daily = Record<DayKey, number>;

export function sumRange(daily: Daily, from: DayKey, to: DayKey): number | null {
  let sum = 0;
  let any = false;
  for (const [k, v] of Object.entries(daily)) {
    if (k >= from && k <= to && Number.isFinite(v)) {
      sum += v;
      any = true;
    }
  }
  return any ? round1(sum) : null;
}

export function round1(n: number) {
  return Math.round(n * 10) / 10;
}

export interface RainPeriods {
  today: number | null;
  yesterday: number | null;
  thisWeek: number | null;
  lastWeek: number | null;
  thisMonth: number | null;
  lastMonth: number | null;
  thisYear: number | null;
  lastYearToDate: number | null; // 1 Jan last year .. same date last year
  lastYear: number | null; // whole previous year
  last7: number | null;
  last30: number | null;
}

export function rainPeriods(daily: Daily, today: DayKey): RainPeriods {
  const ws = weekStart(today);
  const lastYearSame = sameDateLastYear(today);
  const pm = prevMonthEnd(today);
  const prevYear = String(Number(today.slice(0, 4)) - 1);
  return {
    today: sumRange(daily, today, today),
    yesterday: sumRange(daily, addDays(today, -1), addDays(today, -1)),
    thisWeek: sumRange(daily, ws, today),
    lastWeek: sumRange(daily, addDays(ws, -7), addDays(ws, -1)),
    thisMonth: sumRange(daily, monthStart(today), today),
    lastMonth: sumRange(daily, monthStart(pm), pm),
    thisYear: sumRange(daily, yearStart(today), today),
    lastYearToDate: sumRange(daily, yearStart(lastYearSame), lastYearSame),
    lastYear: sumRange(daily, `${prevYear}-01-01`, `${prevYear}-12-31`),
    last7: sumRange(daily, addDays(today, -6), today),
    last30: sumRange(daily, addDays(today, -29), today),
  };
}

export interface YearRow {
  year: number;
  months: (number | null)[]; // 12 entries
  total: number | null;
}

/** Rows newest year first. Months without any data are null. */
export function yearMonthSums(daily: Daily): YearRow[] {
  const acc = new Map<number, (number | null)[]>();
  for (const [k, v] of Object.entries(daily)) {
    if (!Number.isFinite(v)) continue;
    const y = Number(k.slice(0, 4));
    const m = Number(k.slice(5, 7)) - 1;
    if (!acc.has(y)) acc.set(y, Array(12).fill(null));
    const row = acc.get(y)!;
    row[m] = (row[m] ?? 0) + v;
  }
  return [...acc.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([year, months]) => {
      const rounded = months.map((v) => (v == null ? null : round1(v)));
      const present = rounded.filter((v): v is number => v != null);
      return { year, months: rounded, total: present.length ? round1(present.reduce((a, b) => a + b, 0)) : null };
    });
}

export interface MonthDetail {
  days: { key: DayKey; value: number | null }[];
  total: number | null;
  rainDays: number; // days with >= threshold mm
  wettest: { key: DayKey; value: number } | null;
}

export function monthDetail(daily: Daily, year: number, month1: number, threshold = 1): MonthDetail {
  const n = daysInMonth(year, month1);
  const days: MonthDetail['days'] = [];
  let total = 0;
  let any = false;
  let rainDays = 0;
  let wettest: MonthDetail['wettest'] = null;
  for (let d = 1; d <= n; d++) {
    const key = `${year}-${String(month1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const v = daily[key];
    const value = Number.isFinite(v) ? v : null;
    days.push({ key, value });
    if (value != null) {
      any = true;
      total += value;
      if (value >= threshold) rainDays++;
      if (!wettest || value > wettest.value) wettest = { key, value };
    }
  }
  return { days, total: any ? round1(total) : null, rainDays, wettest: wettest && wettest.value > 0 ? wettest : null };
}

export interface TempMonth {
  mean: number | null; // mean of daily (min+max)/2
  min: number | null;
  max: number | null;
  frostDays: number; // min < 0
}

export interface TempYearRow {
  year: number;
  months: TempMonth[];
}

export function tempYearMonth(minD: Daily, maxD: Daily): TempYearRow[] {
  type Acc = { sumMean: number; n: number; min: number | null; max: number | null; frost: number };
  const years = new Map<number, Acc[]>();
  const keys = new Set([...Object.keys(minD), ...Object.keys(maxD)]);
  for (const k of keys) {
    const y = Number(k.slice(0, 4));
    const m = Number(k.slice(5, 7)) - 1;
    if (!years.has(y)) years.set(y, Array.from({ length: 12 }, () => ({ sumMean: 0, n: 0, min: null, max: null, frost: 0 })));
    const a = years.get(y)![m];
    const lo = minD[k];
    const hi = maxD[k];
    if (Number.isFinite(lo)) {
      a.min = a.min == null ? lo : Math.min(a.min, lo);
      if (lo < 0) a.frost++;
    }
    if (Number.isFinite(hi)) a.max = a.max == null ? hi : Math.max(a.max, hi);
    if (Number.isFinite(lo) && Number.isFinite(hi)) {
      a.sumMean += (lo + hi) / 2;
      a.n++;
    }
  }
  return [...years.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([year, acc]) => ({
      year,
      months: acc.map((a) => ({ mean: a.n ? round1(a.sumMean / a.n) : null, min: a.min, max: a.max, frostDays: a.frost })),
    }));
}

export interface Extreme {
  key: DayKey;
  value: number;
}

/** Highest / lowest value within [from, to]. */
export function extremes(daily: Daily, from: DayKey, to: DayKey): { max: Extreme | null; min: Extreme | null } {
  let max: Extreme | null = null;
  let min: Extreme | null = null;
  for (const [key, value] of Object.entries(daily)) {
    if (key < from || key > to || !Number.isFinite(value)) continue;
    if (!max || value > max.value) max = { key, value };
    if (!min || value < min.value) min = { key, value };
  }
  return { max, min };
}

export function countDays(daily: Daily, from: DayKey, to: DayKey, pred: (v: number) => boolean): number {
  let n = 0;
  for (const [k, v] of Object.entries(daily)) if (k >= from && k <= to && Number.isFinite(v) && pred(v)) n++;
  return n;
}

/** Monthly maximum (e.g. max gust) per year, newest year first. */
export function yearMonthMax(daily: Daily): YearRow[] {
  const acc = new Map<number, (number | null)[]>();
  for (const [k, v] of Object.entries(daily)) {
    if (!Number.isFinite(v)) continue;
    const y = Number(k.slice(0, 4));
    const m = Number(k.slice(5, 7)) - 1;
    if (!acc.has(y)) acc.set(y, Array(12).fill(null));
    const row = acc.get(y)!;
    row[m] = row[m] == null ? v : Math.max(row[m]!, v);
  }
  return [...acc.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([year, months]) => {
      const present = months.filter((v): v is number => v != null);
      return { year, months, total: present.length ? Math.max(...present) : null };
    });
}
