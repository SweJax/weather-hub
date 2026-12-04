import { describe, it, expect } from 'vitest';
import { rainPeriods, yearMonthSums, monthDetail, tempYearMonth, sumRange, extremes, yearMonthMax } from './aggregate';
import { isoWeek, weekStart, addDays, sameDateLastYear, keyFromTs, startOfDayTs, prevMonthEnd } from './dates';

describe('dates', () => {
  it('weeks start on Monday', () => {
    expect(weekStart('2026-12-04')).toBe('2026-11-30'); // Friday -> Monday
    expect(weekStart('2026-11-30')).toBe('2026-11-30');
    expect(weekStart('2026-12-06')).toBe('2026-11-30'); // Sunday belongs to same week
  });
  it('ISO week numbers', () => {
    expect(isoWeek('2026-12-04')).toBe(49);
    expect(isoWeek('2021-01-03')).toBe(53);
    expect(isoWeek('2025-12-29')).toBe(1);
  });
  it('adds days across DST and month ends', () => {
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
  });
  it('same date last year handles leap day', () => {
    expect(sameDateLastYear('2028-02-29')).toBe('2027-02-28');
    expect(sameDateLastYear('2026-12-04')).toBe('2025-12-04');
  });
  it('prev month end over new year', () => {
    expect(prevMonthEnd('2026-01-15')).toBe('2025-12-31');
  });
  it('maps timestamps to Stockholm days', () => {
    // 2026-06-30 22:30 UTC = 2026-07-01 00:30 Stockholm (summer time)
    expect(keyFromTs(Date.UTC(2026, 5, 30, 22, 30) / 1000, 'Europe/Stockholm')).toBe('2026-07-01');
    // 2026-12-31 23:30 UTC = 2027-01-01 00:30 Stockholm
    expect(keyFromTs(Date.UTC(2026, 11, 31, 23, 30) / 1000, 'Europe/Stockholm')).toBe('2027-01-01');
  });
  it('start of day respects DST offset', () => {
    expect(startOfDayTs('2026-07-01', 'Europe/Stockholm')).toBe(Date.UTC(2026, 5, 30, 22) / 1000);
    expect(startOfDayTs('2026-01-15', 'Europe/Stockholm')).toBe(Date.UTC(2026, 0, 14, 23) / 1000);
  });
});

describe('rain', () => {
  const daily = {
    '2025-01-10': 3,
    '2025-12-04': 2,
    '2025-12-10': 5,
    '2026-01-02': 1.2,
    '2026-11-15': 4,
    '2026-11-29': 1, // Sunday, last week
    '2026-11-30': 2.5, // Monday, this week
    '2026-12-03': 0.4,
    '2026-12-04': 0.3,
  };
  const p = rainPeriods(daily, '2026-12-04');
  it('periods', () => {
    expect(p.today).toBe(0.3);
    expect(p.yesterday).toBe(0.4);
    expect(p.thisWeek).toBe(3.2);
    expect(p.lastWeek).toBe(1);
    expect(p.thisMonth).toBe(0.7);
    expect(p.lastMonth).toBe(7.5);
    expect(p.thisYear).toBe(9.4);
    expect(p.lastYearToDate).toBe(5); // up to and including 2025-12-04
    expect(p.lastYear).toBe(10);
  });
  it('empty ranges are null, not 0', () => {
    expect(sumRange({}, '2026-01-01', '2026-12-31')).toBeNull();
    expect(rainPeriods({}, '2026-12-04').thisYear).toBeNull();
  });
  it('year x month table', () => {
    const rows = yearMonthSums(daily);
    expect(rows.map((r) => r.year)).toEqual([2026, 2025]);
    expect(rows[0].months[10]).toBe(7.5);
    expect(rows[0].months[11]).toBe(0.7);
    expect(rows[0].months[5]).toBeNull();
    expect(rows[1].total).toBe(10);
  });
  it('month detail', () => {
    const m = monthDetail(daily, 2026, 11);
    expect(m.days).toHaveLength(30);
    expect(m.total).toBe(7.5);
    expect(m.rainDays).toBe(3);
    expect(m.wettest).toEqual({ key: '2026-11-15', value: 4 });
  });
  it('float sums are rounded', () => {
    expect(sumRange({ a: 0.1, b: 0.2 } as any, 'a', 'b')).toBe(0.3);
  });
});

describe('temperature & wind', () => {
  it('monthly mean/min/max and frost days', () => {
    const rows = tempYearMonth(
      { '2026-01-01': -5, '2026-01-02': 1, '2026-02-01': -1 },
      { '2026-01-01': 1, '2026-01-02': 5, '2026-02-01': 3 },
    );
    expect(rows[0].months[0]).toEqual({ mean: 0.5, min: -5, max: 5, frostDays: 1 });
    expect(rows[0].months[1].frostDays).toBe(1);
    expect(rows[0].months[2].mean).toBeNull();
  });
  it('extremes', () => {
    const e = extremes({ '2026-01-01': 3, '2026-01-02': 9, '2026-01-03': -2 }, '2026-01-01', '2026-01-31');
    expect(e.max).toEqual({ key: '2026-01-02', value: 9 });
    expect(e.min).toEqual({ key: '2026-01-03', value: -2 });
  });
  it('monthly max', () => {
    const rows = yearMonthMax({ '2026-01-01': 30, '2026-01-20': 55, '2026-03-01': 20 });
    expect(rows[0].months[0]).toBe(55);
    expect(rows[0].total).toBe(55);
  });
});
