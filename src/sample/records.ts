import "server-only";
import type { DataRecord } from "@/lib/types";

/** Invented records. Fixed values keep the browser tests and screenshots stable. */
const id = (prefix: string, n: number) => `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;

const TITLES: [title: string, slug: string, category: string, status: string][] = [
  ["راهنمای سفر بهاری به کاشان و باغ‌های تاریخی آن", "kashan-spring-guide", "travel", "published"],
  ["چرا صدای شهر در شب متفاوت است؟", "city-night-sounds", "city", "draft"],
  ["گفت‌وگو با کتابداران کتابخانه‌های محلی", "local-librarians", "culture", "review"],
  ["آسمان تابستان را با چشم غیرمسلح ببینید", "summer-sky", "science", "published"],
  ["پیاده‌روی در محله‌های قدیمی: از کوچه‌های باریک تا میدان‌های بزرگ و بازارهای سرپوشیده", "old-quarters-walk", "city", "draft"],
  ["تاریخ کوتاه کاغذ در ایران", "paper-history", "culture", "published"],
  ["آب از کجا به خانه ما می‌رسد؟", "water-journey", "science", "review"],
  ["پنج مسیر آرام برای دوچرخه‌سواری", "quiet-bike-routes", "travel", "draft"],
  ["نمایشگاه عکس‌های خانوادگی", "family-photo-exhibition", "culture", "published"],
  ["چگونه یک باغچه کوچک بسازیم", "small-garden", "city", "review"],
  ["زبان پرندگان مهاجر", "migratory-birds", "science", "draft"],
  ["یک روز در بازار تبریز", "tabriz-bazaar-day", "travel", "published"],
  ["معماری خانه‌های حیاط‌دار", "courtyard-houses", "culture", "draft"],
  ["نقشه‌خوانی برای مسافران تازه‌کار", "map-reading", "travel", "review"],
  ["قطار شهری چطور زمان‌بندی می‌شود؟", "metro-schedule", "city", "published"],
  ["رنگ‌های طبیعی در فرش دستباف", "natural-dyes", "culture", "draft"],
  ["چرا برگ‌ها در پاییز رنگ عوض می‌کنند", "autumn-leaves", "science", "published"],
  ["شب‌مانی در کویر، از آمادگی تا بازگشت", "desert-night", "travel", "draft"],
  ["کتاب‌فروشی‌های کوچک شهر", "small-bookshops", "city", "published"],
  ["صداهای فراموش‌شده موسیقی محلی", "forgotten-local-music", "culture", "review"],
  ["خاک زنده زیر پای ما", "living-soil", "science", "draft"],
  ["جاده‌های جنگلی شمال در پاییز", "northern-forest-roads", "travel", "published"],
  ["بازی‌های حیاط مدرسه", "schoolyard-games", "culture", "draft"],
];

const day = (n: number) => new Date(Date.UTC(2026, 2, 21 + n * 9)).toISOString().slice(0, 10);

export function sampleRecords(): Record<string, DataRecord[]> {
  return {
    articles: TITLES.map(([title, slug, category, status], i) => ({
      id: id("a1b2c3d4", i + 1),
      title, slug, category, status,
      summary: `خلاصه‌ای کوتاه درباره «${title}» برای نمایش در فهرست سایت.`,
      body: "این متن نمونه است و فقط برای آزمایش فرم نوشته شده است.\n\nنشانی منبع: https://example.com/articles?page=2",
      tags: i % 3 === 0 ? ["نمونه", "پیشنهاد سردبیر"] : ["نمونه"],
      publish_date: status === "draft" && i % 2 === 0 ? null : day(i),
      updated_at: new Date(Date.UTC(2026, 11, 28 - i, 20, 45)).toISOString(),
      views: status === "published" ? 1250 * (i + 1) + 37 : 0,
      // Longer than a JavaScript number can hold, to prove that no digit is lost.
      fee: i === 0 ? "9007199254740993" : i % 4 === 1 ? null : String(850000 + i * 125000),
      featured: i % 3 === 0 ? true : i % 3 === 1 ? false : null,
    })),
    events: [
      ["کارگاه نویسندگی خلاق", "00417", "2027-01-14T13:30:00.000Z", "16:30", "تالار نمونه", false, 40, "350000.00"],
      ["نشست آنلاین ویرایش متن", "00418", "2027-01-19T15:00:00.000Z", null, null, true, 250, null],
      ["گفت‌وگوی باز با سردبیران", "00502", "2027-02-02T14:00:00.000Z", "17:00", "کتابخانه نمونه", false, 80, "0.00"],
      ["وبینار عکاسی خبری", "00533", "2027-02-10T20:45:00.000Z", null, null, true, 500, "120000.50"],
    ].map(([name, code, starts_at, doors_open, place, online, capacity, ticket_price], i) => ({
      id: id("e5f6a7b8", i + 1),
      name, code, starts_at, doors_open, place, online, capacity, ticket_price,
    })) as DataRecord[],
  };
}
