import { z } from "zod";
import type { Field, Value } from "./types";

export type FormValues = Record<string, Value>;
type FieldRule = Pick<Field, "name" | "type" | "title" | "required" | "nullable" | "maxLength" | "choices">;

const isEmpty = (v: unknown) => v === null || v === undefined || v === "" || (Array.isArray(v) && v.length === 0);

function check(field: FieldRule, value: Value | undefined): string | null {
  if (isEmpty(value)) return field.required ? `«${field.title}» را وارد کنید.` : null;
  const text = String(value);
  switch (field.type) {
    case "integer":
    case "bigInteger":
      if (!/^-?\d+$/.test(text)) return "یک عدد صحیح وارد کنید.";
      if (field.type === "integer" && Math.abs(Number(text)) > 2_147_483_647) return "این عدد بزرگ‌تر از حد مجاز است.";
      return null;
    case "decimal":
    case "float":
      return /^-?\d+(\.\d+)?$/.test(text) ? null : "یک عدد معتبر وارد کنید.";
    case "boolean":
      return typeof value === "boolean" ? null : "یکی از گزینه‌ها را انتخاب کنید.";
    case "date":
      return isIsoDate(text) ? null : "تاریخ معتبر نیست. نمونه درست: ۱۴۰۵/۰۲/۱۵";
    case "dateTime":
    case "timestamp":
      return isIsoDate(text.slice(0, 10)) && !Number.isNaN(Date.parse(text)) ? null : "تاریخ و ساعت را کامل وارد کنید.";
    case "time":
      return /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(text) ? null : "ساعت معتبر نیست. نمونه درست: ۱۴:۳۰";
    case "json":
      try {
        JSON.parse(text);
        return null;
      } catch {
        return "ساختار JSON درست نیست.";
      }
    case "csv":
      return Array.isArray(value) && value.every((v) => typeof v === "string") ? null : "برچسب‌ها معتبر نیستند.";
    default:
      if (typeof value !== "string") return "مقدار معتبر نیست.";
      if (field.maxLength && value.length > field.maxLength) return "متن بلندتر از حد مجاز است.";
      if (field.choices && !field.choices.some((c) => c.value === value)) return "یکی از گزینه‌ها را انتخاب کنید.";
      return null;
  }
}

function isIsoDate(text: string): boolean {
  const ms = Date.parse(`${text}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(ms) && new Date(ms).toISOString().startsWith(text);
}

/** Built from the field list, so a new model needs no new schema. Used in the form and on the server. */
export function schemaFor(fields: FieldRule[]) {
  return z.record(z.string(), z.any()).superRefine((values, context) => {
    for (const field of fields) {
      const message = check(field, values[field.name] as Value | undefined);
      if (message) context.addIssue({ code: "custom", path: [field.name], message });
    }
  });
}

/** Form text to stored value. Only integer becomes a number; bigInteger and decimal keep their digits. */
export function toStored(field: Pick<Field, "type">, value: Value | undefined): Value {
  if (isEmpty(value)) return field.type === "csv" ? [] : null;
  if (field.type === "integer") return Number(value);
  return value as Value;
}

export function toFormValue(value: Value | undefined): Value {
  return typeof value === "number" ? String(value) : (value ?? null);
}
