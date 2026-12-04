// Swedish labels and number/date formatting.
import type { DayKey } from '../data/dates';

export const MONTHS = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
export const MONTHS_LONG = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];
export const WEEKDAYS = ['mån', 'tis', 'ons', 'tor', 'fre', 'lör', 'sön'];

const nf1 = new Intl.NumberFormat('sv-SE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf0 = new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 0 });

/** 12.3 -> "12,3"; null -> "–" */
export function n1(v: number | null | undefined) {
  return v == null || !Number.isFinite(v) ? '–' : nf1.format(v);
}
export function n0(v: number | null | undefined) {
  return v == null || !Number.isFinite(v) ? '–' : nf0.format(v);
}
export function mm(v: number | null | undefined) {
  return v == null ? '–' : `${n1(v)} mm`;
}
/** Netatmo gives wind in km/h; Swedes use m/s. */
export function ms(kmh: number | null | undefined) {
  return kmh == null ? null : kmh / 3.6;
}

export function time(tsSec: number | undefined, tz: string) {
  if (!tsSec) return '';
  return new Intl.DateTimeFormat('sv-SE', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(new Date(tsSec * 1000));
}

/** '2026-12-04' -> 'fre 4 dec' */
export function dayLabel(key: DayKey, withYear = false) {
  const d = new Date(Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10)));
  const wd = WEEKDAYS[(d.getUTCDay() + 6) % 7];
  return `${wd} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}${withYear ? ' ' + d.getUTCFullYear() : ''}`;
}

const DIRS = ['N', 'NNO', 'NO', 'ONO', 'O', 'OSO', 'SO', 'SSO', 'S', 'SSV', 'SV', 'VSV', 'V', 'VNV', 'NV', 'NNV'];
export function compass(deg: number | undefined) {
  if (deg == null || deg < 0) return '';
  return DIRS[Math.round(deg / 22.5) % 16];
}

export function trendArrow(t?: string) {
  return t === 'up' ? '↗' : t === 'down' ? '↘' : t === 'stable' ? '→' : '';
}
