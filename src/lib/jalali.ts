import { isValidJalaaliDate, jalaaliMonthLength, toGregorian, toJalaali } from "jalaali-js";
import { toLatinDigits, toPersianDigits } from "./digits";

export type JalaliDate = { year: number; month: number; day: number };

export const JALALI_MONTHS = [
  "فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور",
  "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند",
];
export const JALALI_WEEKDAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];

const TEHRAN = "Asia/Tehran";
const pad = (n: number, size = 2) => String(n).padStart(size, "0");

/** A date-only value is plain text ("2026-05-05") and never passes through a time zone. */
export function isoToJalali(iso: string): JalaliDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return null;
  const { jy, jm, jd } = toJalaali(Number(match[1]), Number(match[2]), Number(match[3]));
  return { year: jy, month: jm, day: jd };
}

export function jalaliToIso({ year, month, day }: JalaliDate): string {
  const { gy, gm, gd } = toGregorian(year, month, day);
  return `${pad(gy, 4)}-${pad(gm)}-${pad(gd)}`;
}

export function monthLength(year: number, month: number): number {
  return jalaaliMonthLength(year, month);
}

/** Column of the first day of the month. Saturday is 0. */
export function firstWeekday(year: number, month: number): number {
  return weekday({ year, month, day: 1 });
}

export function weekday(date: JalaliDate): number {
  const { gy, gm, gd } = toGregorian(date.year, date.month, date.day);
  return (new Date(Date.UTC(gy, gm - 1, gd)).getUTCDay() + 1) % 7;
}

export function addDays(date: JalaliDate, days: number): JalaliDate {
  const { gy, gm, gd } = toGregorian(date.year, date.month, date.day);
  const next = new Date(Date.UTC(gy, gm - 1, gd + days));
  const { jy, jm, jd } = toJalaali(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate());
  return { year: jy, month: jm, day: jd };
}

/** Keeps the day where possible. A shorter month uses its last day. */
export function addMonths(date: JalaliDate, months: number): JalaliDate {
  const index = date.year * 12 + (date.month - 1) + months;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  return { year, month, day: Math.min(date.day, monthLength(year, month)) };
}

export function formatJalali(date: JalaliDate): string {
  return toPersianDigits(`${pad(date.year, 4)}/${pad(date.month)}/${pad(date.day)}`);
}

export function formatIsoDate(iso: string): string {
  const date = isoToJalali(iso);
  return date ? formatJalali(date) : iso;
}

/** Accepts Persian, Arabic or Latin digits: "۱۴۰۵/۲/۱۵", "1405-02-15" or "14050215". */
export function parseJalali(text: string): JalaliDate | null {
  const latin = toLatinDigits(text).trim();
  const match = /^(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})$/.exec(latin) ?? /^(\d{4})(\d{2})(\d{2})$/.exec(latin);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  // Outside this range the entry is almost certainly a Gregorian year.
  if (year < 1200 || year > 1599 || !isValidJalaaliDate(year, month, day)) return null;
  return { year, month, day };
}

/** Adds the slashes while the person types digits. Slashes they type themselves are kept, as in "1405/2/15". */
export function maskJalali(text: string): string {
  const parts = toLatinDigits(text).replace(/[-.]/g, "/").replace(/[^\d/]/g, "").split("/").slice(0, 3);
  [4, 2].forEach((size, i) => {
    if ((parts[i] ?? "").length <= size) return;
    parts[i + 1] = parts[i].slice(size) + (parts[i + 1] ?? "");
    parts[i] = parts[i].slice(0, size);
  });
  if (parts[2]) parts[2] = parts[2].slice(0, 2);
  return toPersianDigits(parts.join("/"));
}

export type WallTime = { date: string; time: string };

/** A timestamp is one instant. This gives the Gregorian date and the clock time in Tehran. */
export function instantToTehran(instant: string): WallTime | null {
  const ms = Date.parse(instant);
  if (Number.isNaN(ms)) return null;
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: TEHRAN, calendar: "gregory", numberingSystem: "latn", hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    }).formatToParts(ms).map((p) => [p.type, p.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}:${parts.second}`,
  };
}

/** Tehran used daylight saving time until 2022, so the offset depends on the date. */
export function tehranToInstant({ date, time }: WallTime): string {
  const asUtc = Date.parse(`${date}T${normalizeTime(time)}Z`);
  const offsetAt = (ms: number) => {
    const wall = instantToTehran(new Date(ms).toISOString())!;
    return Date.parse(`${wall.date}T${wall.time}Z`) - Math.floor(ms / 1000) * 1000;
  };
  let result = asUtc - offsetAt(asUtc);
  result = asUtc - offsetAt(result);
  return new Date(result).toISOString();
}

export function normalizeTime(time: string): string {
  return time.length === 5 ? `${time}:00` : time;
}

export function todayInTehran(): JalaliDate {
  return isoToJalali(instantToTehran(new Date().toISOString())!.date)!;
}
