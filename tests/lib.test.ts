import { describe, expect, it } from "vitest";
import { formatNumber, normalizeNumber, toLatinDigits } from "@/lib/digits";
import {
  addDays, addMonths, firstWeekday, formatIsoDate, instantToTehran, isoToJalali, jalaliToIso, maskJalali, monthLength, parseJalali, tehranToInstant,
} from "@/lib/jalali";
import { compatible, resolveComponent } from "@/lib/registry";
import { FIELD_TYPES, type Mapping } from "@/lib/types";
import { schemaFor, toStored } from "@/lib/validation";

describe("Persian dates", () => {
  it("matches known dates", () => {
    expect(formatIsoDate("2026-05-05")).toBe("۱۴۰۵/۰۲/۱۵");
    expect(formatIsoDate("2025-03-21")).toBe("۱۴۰۴/۰۱/۰۱");
    // 1403 is a leap year.
    expect(formatIsoDate("2025-03-20")).toBe("۱۴۰۳/۱۲/۳۰");
    expect(monthLength(1403, 12)).toBe(30);
    expect(monthLength(1404, 12)).toBe(29);
    // 1 Farvardin 1405 was a Saturday, the first column.
    expect(firstWeekday(1405, 1)).toBe(0);
  });

  it("keeps every day from 2000 to 2050 unchanged there and back", () => {
    const formatter = new Intl.DateTimeFormat("en-u-ca-persian-nu-latn", { timeZone: "UTC", year: "numeric", month: "numeric", day: "numeric" });
    for (let t = Date.UTC(2000, 0, 1); t < Date.UTC(2050, 0, 1); t += 86_400_000) {
      const iso = new Date(t).toISOString().slice(0, 10);
      const date = isoToJalali(iso)!;
      if (jalaliToIso(date) !== iso) throw new Error(iso);
      const parts = Object.fromEntries(formatter.formatToParts(t).map((p) => [p.type, p.value]));
      if (`${date.year}/${date.month}/${date.day}` !== `${parts.year}/${parts.month}/${parts.day}`) throw new Error(`calendar differs at ${iso}`);
    }
  });

  it("reads Persian, Arabic and Latin digits and refuses impossible days", () => {
    const day = { year: 1405, month: 2, day: 15 };
    for (const text of ["۱۴۰۵/۰۲/۱۵", "١٤٠٥/٢/١٥", "1405-2-15", "14050215"]) expect(parseJalali(text)).toEqual(day);
    for (const text of ["1404/12/30", "1405/13/01", "2026/05/05", "1405/2", ""]) expect(parseJalali(text)).toBeNull();
  });

  it("adds slashes while typing, one key at a time", () => {
    expect(maskJalali("14050215")).toBe("۱۴۰۵/۰۲/۱۵");
    expect([..."14050215"].reduce((text, key) => maskJalali(text + key), "")).toBe("۱۴۰۵/۰۲/۱۵");
    expect([..."1405/2/15"].reduce((text, key) => maskJalali(text + key), "")).toBe("۱۴۰۵/۲/۱۵");
  });

  it("moves by day and month across month ends", () => {
    expect(addDays({ year: 1404, month: 12, day: 29 }, 1)).toEqual({ year: 1405, month: 1, day: 1 });
    expect(addMonths({ year: 1405, month: 6, day: 31 }, 1)).toEqual({ year: 1405, month: 7, day: 30 });
    expect(addMonths({ year: 1405, month: 1, day: 5 }, -1)).toEqual({ year: 1404, month: 12, day: 5 });
  });

  it("converts between an instant and Tehran time, also in the old summer time", () => {
    // 20:45 UTC is already the next day in Tehran.
    expect(instantToTehran("2026-12-28T20:45:00.000Z")).toEqual({ date: "2026-12-29", time: "00:15:00" });
    for (const instant of ["2026-12-28T20:45:00.000Z", "2021-07-01T10:00:00.000Z", "2021-12-01T10:00:00.000Z"]) {
      expect(tehranToInstant(instantToTehran(instant)!)).toBe(instant);
    }
    expect(instantToTehran("2021-07-01T10:00:00.000Z")!.time).toBe("14:30:00");
  });
});

describe("numbers", () => {
  it("keeps every digit of large and exact numbers", () => {
    expect(formatNumber("9007199254740993")).toBe("۹٬۰۰۷٬۱۹۹٬۲۵۴٬۷۴۰٬۹۹۳");
    expect(formatNumber("350000.50")).toBe("۳۵۰٬۰۰۰٫۵۰");
    expect(normalizeNumber("۹٬۰۰۷٬۱۹۹٬۲۵۴٬۷۴۰٬۹۹۳")).toBe("9007199254740993");
    expect(normalizeNumber("۱۲٫۵")).toBe("12.5");
    expect(toStored({ type: "bigInteger" }, "9007199254740993")).toBe("9007199254740993");
    expect(toLatinDigits("۰۰۴۱۷")).toBe("00417");
  });
});

describe("validation", () => {
  const schema = schemaFor([
    { name: "a", type: "string", title: "الف", required: true },
    { name: "d", type: "date", title: "تاریخ" },
    { name: "n", type: "integer", title: "عدد" },
  ]);
  it("reports the right fields", () => {
    expect(schema.safeParse({ a: "x", d: null, n: "12" }).success).toBe(true);
    const result = schema.safeParse({ a: "", d: "2026-02-30", n: "1.5" });
    expect(result.error?.issues.map((i) => i.path[0])).toEqual(["a", "d", "n"]);
  });
});

describe("component choice", () => {
  const field = { name: "fee", type: "bigInteger" as const };
  const mapping: Mapping = {
    places: { "m.fee": { table: "display.number" } },
    fields: { "m.fee": { display: "display.amount" } },
    types: { bigInteger: { display: "display.number", form: "form.amount" } },
  };
  it("prefers the place, then the field, then the type", () => {
    expect(resolveComponent(mapping, "m", field, "table")).toEqual({ key: "display.number", source: "place" });
    expect(resolveComponent(mapping, "m", field, "detail")).toEqual({ key: "display.amount", source: "field" });
    expect(resolveComponent(mapping, "m", field, "edit")).toEqual({ key: "form.amount", source: "type" });
    expect(resolveComponent(mapping, "m", field, "filter")).toEqual({ key: "filter.number-range", source: "builtin" });
  });
  it("ignores a setting that does not fit the type", () => {
    const wrong: Mapping = { places: {}, fields: { "m.fee": { form: "form.switch" } }, types: {} };
    expect(resolveComponent(wrong, "m", field, "edit")).toEqual({ key: "form.number", source: "builtin" });
  });
  it("offers no two-state control for a boolean that may be empty", () => {
    expect(compatible({ type: "boolean", nullable: true }, "form")).toEqual(["form.boolean-choice"]);
  });
  it("has a component for every type in every place", () => {
    for (const type of FIELD_TYPES) for (const kind of ["form", "display", "filter"] as const) expect(compatible({ type }, kind).length, `${type} ${kind}`).toBeGreaterThan(0);
  });
});
