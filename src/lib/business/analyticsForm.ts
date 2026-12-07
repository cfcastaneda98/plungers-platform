// Pure helpers for the Analytics page: date ranges, chart maths and number formatting. No React or network code.
// Dates are plain "YYYY-MM-DD" strings in the BUSINESS time zone, matching the database function.

import type { AnalyticsDay } from "./types";

export const MAX_RANGE_DAYS = 366;
export const PRESET_DAYS = [7, 30, 90, 365] as const;
/** Longer ranges are drawn by week so the charts stay readable. */
export const MAX_DAILY_POINTS = 92;

const DENVER = "America/Denver";

export function todayInZone(zone: string, now: Date = new Date()): string {
  const fmt = (tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  try { return fmt(zone); } catch { return fmt(DENVER); }
}

const isIso = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
const toMs = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

export function addDays(iso: string, n: number): string {
  return new Date(toMs(iso) + n * 86_400_000).toISOString().slice(0, 10);
}
export const daysInclusive = (from: string, to: string) => Math.round((toMs(to) - toMs(from)) / 86_400_000) + 1;

export const rangeForDays = (today: string, days: number) => ({ from: addDays(today, -(days - 1)), to: today });

export type RangeProblem = "required" | "order" | "future" | "tooLong";
export function customRangeProblem(from: string, to: string, today: string): RangeProblem | null {
  if (!isIso(from) || !isIso(to)) return "required";
  if (from > to) return "order";
  if (to > today) return "future";
  if (daysInclusive(from, to) > MAX_RANGE_DAYS) return "tooLong";
  return null;
}

export interface Bucket { start: string; end: string; gross: number; bookings: number }

/** Daily points for short ranges, 7-day groups (oldest first) for long ones. Totals are preserved exactly. */
export function bucketSeries(daily: AnalyticsDay[], maxDaily: number = MAX_DAILY_POINTS): Bucket[] {
  if (daily.length <= maxDaily) return daily.map((d) => ({ start: d.day, end: d.day, gross: Number(d.gross), bookings: d.bookings }));
  const out: Bucket[] = [];
  for (let i = 0; i < daily.length; i += 7) {
    const chunk = daily.slice(i, i + 7);
    out.push({ start: chunk[0].day, end: chunk[chunk.length - 1].day, gross: chunk.reduce((a, d) => a + Number(d.gross), 0), bookings: chunk.reduce((a, d) => a + d.bookings, 0) });
  }
  return out;
}

/** A round upper bound for a chart axis (1, 2, 2.5, 5 or 10 x a power of ten), never below the data. */
export function niceMax(value: number): number {
  if (!(value > 0)) return 1;
  const mag = 10 ** Math.floor(Math.log10(value));
  for (const c of [1, 2, 2.5, 5, 10]) if (value <= c * mag + 1e-9) return c * mag;
  return 10 * mag;
}
export const axisTicks = (max: number) => [0, max / 2, max];

export type Change = { dir: "up" | "down" | "flat" | "none"; value: number };
export function changeInfo(pct: number | null | undefined): Change {
  if (pct === null || pct === undefined || Number.isNaN(pct)) return { dir: "none", value: 0 };
  const v = Math.abs(Math.round(pct));
  if (v === 0) return { dir: "flat", value: 0 };
  return { dir: pct > 0 ? "up" : "down", value: v };
}

/** "$8,420" or "$65.78": cents only when needed. */
export function formatMoney(amount: number, locale: string, currency = "USD"): string {
  const n = Number(amount) || 0;
  const whole = Math.abs(n - Math.round(n)) < 0.005;
  return new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 }).format(n);
}
/** Short axis labels: $1k, $2.5k. */
export function formatAxisMoney(amount: number, locale: string): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency: "USD", notation: "compact", minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(amount);
}

/** SVG coordinates for a series inside a width x height box (y grows downward). */
export function plotPoints(values: number[], width: number, height: number, max: number): { x: number; y: number }[] {
  const n = values.length;
  return values.map((v, i) => ({ x: n === 1 ? width / 2 : (i / (n - 1)) * width, y: height - (Math.max(0, v) / max) * height }));
}
