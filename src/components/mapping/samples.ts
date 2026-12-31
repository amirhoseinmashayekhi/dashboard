import type { Field, FieldType, Value } from "@/lib/types";

export const TYPE_TITLES: Record<FieldType, string> = {
  string: "متن کوتاه", text: "متن بلند", integer: "عدد صحیح", bigInteger: "عدد صحیح بزرگ", decimal: "عدد اعشاری دقیق", float: "عدد اعشاری",
  boolean: "بله یا خیر", date: "تاریخ", dateTime: "تاریخ و ساعت محلی", timestamp: "لحظه با منطقه زمانی", time: "ساعت", uuid: "شناسه یکتا",
  json: "داده ساختاریافته", csv: "فهرست برچسب", hash: "مقدار محرمانه", binary: "داده دودویی", unknown: "نوع ناشناخته", alias: "فیلد نمایشی یا رابطه",
  geometry: "شکل جغرافیایی", "geometry.Point": "نقطه", "geometry.LineString": "خط", "geometry.Polygon": "چندضلعی",
  "geometry.MultiPoint": "چند نقطه", "geometry.MultiLineString": "چند خط", "geometry.MultiPolygon": "چند چندضلعی",
};

const VALUES: Partial<Record<FieldType, Value>> = {
  string: "نمونه متن", text: "این یک متن نمونه بلندتر است تا شکستن سطر و خلاصه شدن آن در جدول دیده شود.", integer: "12500", bigInteger: "9007199254740993",
  decimal: "1250000.50", float: "12.75", boolean: true, date: "2026-05-05", dateTime: "2026-05-05T14:30:00", timestamp: "2026-05-05T11:00:00.000Z",
  time: "14:30:00", uuid: "a1b2c3d4-0000-4000-8000-000000000001", json: '{"key": "value"}', csv: ["نمونه", "فرهنگ"],
};

export function sampleValue(field: Pick<Field, "type" | "choices" | "technical">): Value {
  if (field.choices?.length) return field.choices[0].value;
  if (field.technical) return "sample-code-01";
  return VALUES[field.type] ?? null;
}
