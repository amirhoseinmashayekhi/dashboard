import "server-only";
import { randomUUID } from "node:crypto";
import { instantToTehran } from "@/lib/jalali";
import { resolveComponent } from "@/lib/registry";
import type { DataRecord, Field, FormSection, Group, Menu, Model, Place, ResolvedField, Value } from "@/lib/types";
import { schemaFor, toStored, type FormValues } from "@/lib/validation";
import { accessTo, canOpenMenu, inScope, project, readableFields, writableFields } from "./access";
import { getConfig, getRecords } from "./source";

export const PAGE_SIZE = 10;

/** A choice that the person may not set gets the first value their group may see. */
function startValues({ model, access }: Context): Record<string, Value> {
  const writable = writableFields(model, access);
  return Object.fromEntries(
    model.fields
      .filter((f) => f.required && f.choices?.length && !writable.includes(f))
      .map((f) => [f.name, access.rows?.[f.name]?.[0] ?? f.choices![0].value]),
  );
}

/** A menu filter must not set a value that the person has no permission to set. */
function canCreate(context: Context): boolean {
  if (!context.access.create) return false;
  const writable = writableFields(context.model, context.access);
  const start = startValues(context);
  return Object.entries(context.menu.filter ?? {}).every(([name, value]) => writable.some((f) => f.name === name) || start[name] === value);
}

type Context = { menu: Menu; model: Model; access: NonNullable<ReturnType<typeof accessTo>> };

/** Every read and write starts here, so a direct address gets the same checks as a click. */
function open(viewer: Group, menuId: string): Context | null {
  const { menus, models } = getConfig();
  const menu = menus.find((m) => m.id === menuId);
  if (!menu || !canOpenMenu(viewer, menu)) return null;
  const model = models.find((m) => m.key === menu.model);
  const access = model && accessTo(viewer, model.key);
  return model && access ? { menu, model, access } : null;
}

function resolve(model: Model, fields: Field[], place: Place): ResolvedField[] {
  const { mapping } = getConfig();
  return fields.map((f) => ({ ...f, component: resolveComponent(mapping, model.key, f, place).key }));
}

export type ListQuery = { search: string; sort?: string; descending: boolean; page: number; filters: Record<string, string> };

export type ListView = {
  menuId: string;
  title: string;
  itemTitle: string;
  titleField: string;
  columns: ResolvedField[];
  filters: ResolvedField[];
  /** What the menu always applies, in words, so the person knows why records are missing. */
  fixedFilter: string[];
  rows: DataRecord[];
  total: number;
  page: number;
  pageCount: number;
  can: { create: boolean; update: boolean; delete: boolean };
};

function dateOf(field: Field, value: Value): string {
  if (field.type === "timestamp") return instantToTehran(String(value))?.date ?? "";
  return String(value).slice(0, 10);
}

function compare(a: Value, b: Value, field: Field): number {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
  if (field.type === "bigInteger") {
    const difference = BigInt(String(a)) - BigInt(String(b));
    return difference > 0n ? 1 : difference < 0n ? -1 : 0;
  }
  if (["integer", "decimal", "float", "boolean"].includes(field.type)) return Number(a) - Number(b);
  return String(a).localeCompare(String(b), "fa");
}

function matchesFilter(record: DataRecord, field: ResolvedField, wanted: string): boolean {
  const value = record[field.name] ?? null;
  switch (field.component) {
    case "filter.boolean":
      return wanted === "null" ? value === null : String(value) === wanted;
    case "filter.date-range":
    case "filter.number-range": {
      if (value === null) return false;
      const [from, to] = wanted.split("..");
      if (field.component === "filter.date-range") {
        const date = dateOf(field, value);
        return (!from || date >= from) && (!to || date <= to);
      }
      return (!from || Number(value) >= Number(from)) && (!to || Number(value) <= Number(to));
    }
    case "filter.text":
      return String(value ?? "").includes(wanted);
    default:
      return String(value) === wanted;
  }
}

export function listContent(viewer: Group, menuId: string, query: ListQuery): ListView | null {
  const context = open(viewer, menuId);
  if (!context) return null;
  const { menu, model, access } = context;
  const readable = readableFields(model, access);
  const pick = (names: string[] = []) => names.flatMap((n) => readable.find((f) => f.name === n) ?? []);
  const columns = resolve(model, pick(menu.columns), "table").filter((f) => f.component !== "display.hidden");
  const filters = resolve(model, pick(menu.filters), "filter").filter((f) => f.component !== "filter.none");
  const sort = columns.find((f) => f.name === query.sort);
  const searchable = readable.filter((f) => f.type === "string" || f.type === "text");
  const search = query.search.trim();

  const found = getRecords(model.key)
    .filter((r) => inScope(r, menu, access))
    .filter((r) => !search || searchable.some((f) => String(r[f.name] ?? "").includes(search)))
    .filter((r) => filters.every((f) => !query.filters[f.name] || matchesFilter(r, f, query.filters[f.name])));
  if (sort) {
    // Records without a value stay last in both directions.
    found.sort((a, b) => {
      const [x, y] = [a[sort.name] ?? null, b[sort.name] ?? null];
      const order = compare(x, y, sort);
      return x === null || y === null || !query.descending ? order : -order;
    });
  }

  const pageCount = Math.ceil(found.length / PAGE_SIZE);
  const page = Math.min(Math.max(1, query.page), Math.max(1, pageCount));
  return {
    menuId,
    title: menu.title,
    itemTitle: model.itemTitle,
    titleField: model.titleField,
    columns,
    filters,
    fixedFilter: Object.entries(menu.filter ?? {}).flatMap(([name, value]) => {
      const field = readable.find((f) => f.name === name);
      if (!field) return [];
      const label = field.choices?.find((c) => c.value === value)?.label ?? (value === true ? "بله" : value === false ? "خیر" : String(value));
      return [`${field.title}: ${label}`];
    }),
    rows: found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((r) => project(r, readable.filter((f) => f.name === model.titleField || columns.some((c) => c.name === f.name)))),
    total: found.length,
    page,
    pageCount,
    can: { create: canCreate(context), update: !!access.update, delete: !!access.delete },
  };
}

export type RecordView = {
  menuId: string;
  menuTitle: string;
  itemTitle: string;
  title: string;
  mode: "create" | "edit" | "detail";
  sections: FormSection[];
  fields: ResolvedField[];
  /** Shown beside the form: fields that this person may read but not change. */
  info: ResolvedField[];
  record: DataRecord;
};

export function openRecord(viewer: Group, menuId: string, recordId: string | null): RecordView | null {
  const context = open(viewer, menuId);
  if (!context) return null;
  const { menu, model, access } = context;
  const writable = writableFields(model, access);
  const readable = readableFields(model, access);
  const base = { menuId, menuTitle: menu.title, itemTitle: model.itemTitle };

  const layout = (fields: ResolvedField[]) =>
    model.form
      .map((s) => ({ ...s, fields: s.fields.filter((f) => fields.some((x) => x.name === f.name)) }))
      .filter((s) => s.fields.length > 0);

  if (recordId === null) {
    if (!canCreate(context)) return null;
    const fields = resolve(model, writable, "create");
    // Start from the fixed filter, so a record made in "drafts" is a draft.
    const defaults = Object.fromEntries(Object.entries(menu.filter ?? {}).filter(([n]) => writable.some((f) => f.name === n)));
    return { ...base, title: `ثبت ${model.itemTitle}`, mode: "create", sections: layout(fields), fields, info: [], record: { id: "", ...defaults } };
  }

  const record = getRecords(model.key).find((r) => r.id === recordId);
  if (!record || !inScope(record, menu, access)) return null;
  const mode = access.update ? "edit" : "detail";
  const fields =
    mode === "edit"
      ? resolve(model, writable.filter((f) => readable.includes(f)), "edit")
      : resolve(model, readable, "detail").filter((f) => f.component !== "display.hidden");
  const inForm = (f: Field) => model.form.some((s) => s.fields.some((x) => x.name === f.name));
  const info = resolve(model, readable.filter((f) => !fields.some((x) => x.name === f.name) || !inForm(f)), "detail")
    .filter((f) => f.component !== "display.hidden");
  return {
    ...base, mode, fields, info, sections: layout(fields),
    title: String(record[model.titleField] ?? model.itemTitle),
    record: project(record, [...fields, ...info]),
  };
}

export type SaveResult = { ok: true } | { ok: false; message: string; errors?: Record<string, string> };

const DENIED: SaveResult = { ok: false, message: "اجازه این کار را ندارید یا این مورد دیگر در دسترس نیست." };

export function saveContent(viewer: Group, menuId: string, recordId: string | null, input: FormValues): SaveResult {
  const context = open(viewer, menuId);
  if (!context || typeof input !== "object" || input === null) return DENIED;
  const { menu, model, access } = context;
  if (recordId === null ? !canCreate(context) : !access.update) return DENIED;

  const records = getRecords(model.key);
  const existing = recordId === null ? null : records.find((r) => r.id === recordId);
  if (recordId !== null && (!existing || !inScope(existing, menu, access))) return DENIED;

  const writable = writableFields(model, access);
  // A field outside the permission is refused, not quietly dropped.
  if (Object.keys(input).some((name) => !writable.some((f) => f.name === name))) return DENIED;

  const values: FormValues = existing ? { ...project(existing, writable), ...input } : input;
  const parsed = schemaFor(writable).safeParse(values);
  const errors: Record<string, string> = {};
  if (!parsed.success) for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
  for (const field of writable) {
    const value = values[field.name];
    if (field.unique && value && records.some((r) => r.id !== recordId && r[field.name] === value)) {
      errors[field.name] ??= `این مقدار برای «${field.title}» قبلاً ثبت شده است.`;
    }
  }
  if (Object.keys(errors).length > 0) return { ok: false, message: "چند مورد نیاز به اصلاح دارد.", errors };

  const changes = Object.fromEntries(
    writable.filter((f) => f.name in input).map((f) => [f.name, toStored(f, input[f.name])]),
  );
  for (const field of model.fields) if (field.special === "date-updated") changes[field.name] = new Date().toISOString();

  if (existing) {
    const next = { ...existing, ...changes };
    // Leaving the menu's filter is fine. Leaving the rows this group may touch is not.
    if (!inScope(next, { ...menu, filter: undefined }, access)) return DENIED;
    Object.assign(existing, changes);
  } else {
    const blank = Object.fromEntries(model.fields.map((f) => [f.name, null]));
    const created: DataRecord = { ...blank, ...startValues(context), ...menu.filter, ...changes, id: randomUUID() };
    if (!inScope(created, { ...menu, filter: undefined }, access)) return DENIED;
    records.unshift(created);
  }
  return { ok: true };
}

export function deleteContent(viewer: Group, menuId: string, recordId: string): SaveResult {
  const context = open(viewer, menuId);
  if (!context?.access.delete) return DENIED;
  const records = getRecords(context.model.key);
  const index = records.findIndex((r) => r.id === recordId && inScope(r, context.menu, context.access));
  if (index < 0) return DENIED;
  records.splice(index, 1);
  return { ok: true };
}
