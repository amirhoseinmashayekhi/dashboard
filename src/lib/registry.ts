import type { Field, FieldType, Kind, Mapping, Place } from "./types";

type ComponentInfo = { title: string; kind: Kind; types: FieldType[]; note?: string; needsChoices?: boolean };

const NUMBERS: FieldType[] = ["integer", "bigInteger", "decimal", "float"];
const UNSUPPORTED: FieldType[] = [
  "binary", "unknown", "alias", "geometry", "geometry.Point", "geometry.LineString", "geometry.Polygon",
  "geometry.MultiPoint", "geometry.MultiLineString", "geometry.MultiPolygon",
];

/**
 * The only components a setting may name. A mapping is data, so it can pick a key from
 * this list but can never bring its own code. The first match for a type is its default.
 */
export const COMPONENTS = {
  "form.select": { title: "انتخاب از گزینه‌ها", kind: "form", types: ["string"], needsChoices: true },
  "form.text": { title: "متن یک‌خطی", kind: "form", types: ["string"] },
  "form.radio": { title: "دکمه‌های رادیویی", kind: "form", types: ["string"], needsChoices: true },
  "form.textarea": { title: "متن چندخطی", kind: "form", types: ["text", "string"] },
  "form.number": { title: "عدد", kind: "form", types: NUMBERS },
  "form.amount": { title: "مبلغ (تومان)", kind: "form", types: NUMBERS, note: "واحد ذخیره‌سازی فیلد باید پیش از انتشار بررسی شود." },
  "form.switch": { title: "کلید", kind: "form", types: ["boolean"] },
  "form.checkbox": { title: "چک‌باکس", kind: "form", types: ["boolean"] },
  "form.boolean-choice": { title: "بله، خیر یا بدون مقدار", kind: "form", types: ["boolean"] },
  "form.date-picker": { title: "تقویم شمسی بازشو", kind: "form", types: ["date"] },
  "form.date-text": { title: "ورودی شمسی بدون تقویم", kind: "form", types: ["date"] },
  "form.datetime-picker": { title: "تقویم شمسی با ساعت", kind: "form", types: ["dateTime", "timestamp"] },
  "form.time": { title: "ساعت ۲۴ ساعته", kind: "form", types: ["time"] },
  "form.readonly-id": { title: "شناسه فقط‌خواندنی", kind: "form", types: ["uuid"] },
  "form.tags": { title: "برچسب‌ها", kind: "form", types: ["csv"] },
  "form.json": { title: "ویرایشگر JSON", kind: "form", types: ["json"] },
  "form.secret": { title: "ورود مقدار جدید", kind: "form", types: ["hash"], note: "مقدار فعلی هیچ‌وقت نمایش داده نمی‌شود." },
  "form.unsupported": { title: "ویرایش غیرفعال", kind: "form", types: UNSUPPORTED, note: "تا تعیین قرارداد داده، ویرایش این نوع بسته است." },

  "display.badge": { title: "نشان رنگی", kind: "display", types: ["string"], needsChoices: true },
  "display.text": { title: "متن", kind: "display", types: ["string", "text"] },
  "display.excerpt": { title: "خلاصه متن", kind: "display", types: ["text", "string"] },
  "display.number": { title: "عدد با جداکننده", kind: "display", types: NUMBERS },
  "display.amount": { title: "مبلغ (تومان)", kind: "display", types: NUMBERS, note: "واحد ذخیره‌سازی فیلد باید پیش از انتشار بررسی شود." },
  "display.boolean": { title: "بله، خیر یا بدون مقدار", kind: "display", types: ["boolean"] },
  "display.date": { title: "تاریخ شمسی", kind: "display", types: ["date"] },
  "display.datetime": { title: "تاریخ شمسی و ساعت", kind: "display", types: ["dateTime", "timestamp"] },
  "display.datetime-date": { title: "فقط تاریخ شمسی", kind: "display", types: ["dateTime", "timestamp"] },
  "display.time": { title: "ساعت", kind: "display", types: ["time"] },
  "display.code": { title: "شناسه چپ‌به‌راست", kind: "display", types: ["uuid", "string", "json"] },
  "display.tags": { title: "برچسب‌ها", kind: "display", types: ["csv"] },
  "display.hidden": { title: "پنهان", kind: "display", types: ["hash", ...UNSUPPORTED] },

  "filter.select": { title: "انتخاب از گزینه‌ها", kind: "filter", types: ["string"], needsChoices: true },
  "filter.text": { title: "شامل متن", kind: "filter", types: ["string", "text", "csv"] },
  "filter.number-range": { title: "بازه عددی", kind: "filter", types: NUMBERS },
  "filter.boolean": { title: "همه، بله یا خیر", kind: "filter", types: ["boolean"] },
  "filter.date-range": { title: "بازه تاریخ شمسی", kind: "filter", types: ["date", "dateTime", "timestamp"] },
  "filter.none": { title: "بدون فیلتر", kind: "filter", types: ["time", "uuid", "json", "hash", ...UNSUPPORTED] },
} as const satisfies Record<string, ComponentInfo>;

export type ComponentKey = keyof typeof COMPONENTS;
type FieldLike = Pick<Field, "type"> & Partial<Pick<Field, "choices" | "nullable" | "technical">>;

export const componentInfo = (key: ComponentKey): ComponentInfo => COMPONENTS[key];

export const PLACES: { id: Place; title: string; kind: Kind }[] = [
  { id: "table", title: "جدول", kind: "display" },
  { id: "create", title: "فرم ایجاد", kind: "form" },
  { id: "edit", title: "فرم ویرایش", kind: "form" },
  { id: "detail", title: "جزئیات", kind: "display" },
  { id: "filter", title: "فیلتر", kind: "filter" },
];

export const kindOf = (place: Place): Kind => PLACES.find((p) => p.id === place)!.kind;

export function compatible(field: FieldLike, kind: Kind): ComponentKey[] {
  return (Object.keys(COMPONENTS) as ComponentKey[]).filter((key) => {
    const info = componentInfo(key);
    if (info.kind !== kind || !info.types.includes(field.type)) return false;
    if (info.needsChoices && !field.choices?.length) return false;
    // Two-state controls would silently turn "no value" into "no".
    if (field.nullable && (key === "form.switch" || key === "form.checkbox")) return false;
    return true;
  });
}

export function builtinDefault(field: FieldLike, kind: Kind): ComponentKey {
  const options = compatible(field, kind);
  if (field.technical && options.includes("display.code")) return "display.code";
  return options[0];
}

export type Source = "place" | "field" | "type" | "builtin";
export const SOURCE_TITLES: Record<Source, string> = {
  place: "ویژه همین محل",
  field: "تنظیم فیلد",
  type: "پیش‌فرض نوع داده",
  builtin: "پیش‌فرض سامانه",
};

/** Order from the README: this place, then the field in its model, then the data type. */
export function resolveComponent(
  mapping: Mapping, model: string, field: Pick<Field, "name"> & FieldLike, place: Place,
): { key: ComponentKey; source: Source } {
  const kind = kindOf(place);
  const id = `${model}.${field.name}`;
  const options = compatible(field, kind);
  const candidates: [Source, ComponentKey | undefined][] = [
    ["place", mapping.places[id]?.[place]],
    ["field", mapping.fields[id]?.[kind]],
    ["type", mapping.types[field.type]?.[kind]],
  ];
  for (const [source, key] of candidates) {
    if (key && options.includes(key)) return { key, source };
  }
  return { key: builtinDefault(field, kind), source: "builtin" };
}
