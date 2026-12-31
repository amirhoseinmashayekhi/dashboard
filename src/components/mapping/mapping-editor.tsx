"use client";

import { RotateCcw, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import {
  builtinDefault, compatible, componentInfo, kindOf, PLACES, resolveComponent, SOURCE_TITLES, type ComponentKey, type Source,
} from "@/lib/registry";
import { FIELD_TYPES, type Field, type Kind, type Mapping, type Place, type Value } from "@/lib/types";
import { FilterInput } from "../content/filter-input";
import { FieldInput } from "../fields/field-input";
import { FieldValue } from "../fields/field-value";
import { Button } from "../ui/button";
import { Modal } from "../ui/modal";
import { PageHeader } from "../ui/page-header";
import { sampleValue, TYPE_TITLES } from "./samples";

type ModelInfo = { key: string; title: string; fields: Field[] };
type Level = "place" | "field" | "type";
/** Every row is a field. For the general rules it is a made-up field of that type. */
type Row = { id: string; field: Field; model: string | null };

const KIND_TITLES: Record<Kind, string> = { display: "جدول و جزئیات", form: "هر دو فرم", filter: "فیلتر" };
const TYPE_ROWS: Row[] = FIELD_TYPES.map((type) => ({ id: type, model: null, field: { name: type, type, title: TYPE_TITLES[type] } }));

function read(mapping: Mapping, row: Row, place: Place, level: Level): ComponentKey | undefined {
  if (level === "type") return mapping.types[row.field.type]?.[kindOf(place)];
  return level === "field" ? mapping.fields[row.id]?.[kindOf(place)] : mapping.places[row.id]?.[place];
}

function write(mapping: Mapping, row: Row, place: Place, level: Level, key: ComponentKey | undefined): Mapping {
  const kind = kindOf(place);
  if (level === "type") return { ...mapping, types: { ...mapping.types, [row.field.type]: { ...mapping.types[row.field.type], [kind]: key } } };
  if (level === "field") return { ...mapping, fields: { ...mapping.fields, [row.id]: { ...mapping.fields[row.id], [kind]: key } } };
  return { ...mapping, places: { ...mapping.places, [row.id]: { ...mapping.places[row.id], [place]: key } } };
}

function resolved(mapping: Mapping, row: Row, place: Place): { key: ComponentKey; source: Source } {
  if (row.model) return resolveComponent(mapping, row.model, row.field, place);
  const key = read(mapping, row, place, "type");
  return key ? { key, source: "type" } : { key: builtinDefault(row.field, kindOf(place)), source: "builtin" };
}

export function MappingEditor({ models, published }: { models: ModelInfo[]; published: Mapping }) {
  const [draft, setDraft] = useState(published);
  const [place, setPlace] = useState<Place>("table");
  const [scope, setScope] = useState("");
  const [selected, setSelected] = useState(TYPE_ROWS[0].id);
  const [sheet, setSheet] = useState(false);
  const wide = useWide();

  const model = models.find((m) => m.key === scope);
  const rows: Row[] = model ? model.fields.map((field) => ({ id: `${model.key}.${field.name}`, field, model: model.key })) : TYPE_ROWS;
  const row = rows.find((r) => r.id === selected) ?? rows[0];
  const changed = JSON.stringify(draft) !== JSON.stringify(published);
  const panel = <FieldPanel key={`${row.id}-${place}`} row={row} place={place} draft={draft} setDraft={setDraft} />;

  return (
    <>
      <PageHeader title="نگاشت کامپوننت"
        description="مشخص کنید هر نوع داده یا فیلد در هر بخش چگونه نمایش داده شود. تنظیم محل بر تنظیم فیلد، و تنظیم فیلد بر پیش‌فرض نوع داده مقدم است."
        actions={<Button disabled={!changed} onClick={() => setDraft(published)}><RotateCcw size={17} aria-hidden />کنار گذاشتن پیش‌نویس</Button>} />
      <p className="mb-4 rounded-control bg-warning-soft px-3 py-2 text-warning">
        تغییرات این صفحه فقط پیش‌نویس آزمایشی‌اند و با بستن صفحه از بین می‌روند. ذخیره و انتشار هنوز ساخته نشده است.
      </p>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <section className="card min-w-0" aria-label="فهرست نگاشت">
          <div className="flex flex-col gap-3 border-b border-line p-4">
            <label className="w-full sm:w-64">
              <span className="mb-1 block text-xs text-ink-muted">تنظیم برای</span>
              <select className="control" value={scope} onChange={(e) => setScope(e.target.value)}>
                <option value="">همه مدل‌ها، بر اساس نوع داده</option>
                {models.map((m) => <option key={m.key} value={m.key}>مدل {m.title}</option>)}
              </select>
            </label>
            <div role="group" aria-label="محل نمایش" className="flex flex-wrap gap-1">
              {PLACES.map((p) => (
                <button key={p.id} type="button" aria-pressed={p.id === place} onClick={() => setPlace(p.id)}
                  className={`h-8 rounded-lg px-3 ${p.id === place ? "bg-brand text-white" : "bg-canvas text-ink-muted hover:text-ink"}`}>{p.title}</button>
              ))}
            </div>
          </div>
          <ul className="divide-y divide-line">
            {rows.map((r) => {
              const { key, source } = resolved(draft, r, place);
              const current = r.id === row.id;
              return (
                <li key={r.id}>
                  <button type="button" aria-pressed={current} onClick={() => { setSelected(r.id); if (!wide) setSheet(true); }}
                    className={`grid w-full grid-cols-1 gap-x-4 gap-y-0.5 px-4 py-2.5 text-start sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-center ${current ? "bg-brand-soft" : "hover:bg-canvas"}`}>
                    <span className="min-w-0">
                      <span className="font-medium">{r.field.title}</span>{" "}
                      <bdi dir="ltr" className="ms-1 font-mono text-xs text-ink-muted">{r.model ? `${r.field.name}: ${r.field.type}` : r.field.type}</bdi>
                    </span>
                    <span className="flex min-w-0 flex-wrap items-center gap-x-2">
                      {componentInfo(key).title}
                      <span className={`text-xs ${source === "builtin" ? "text-ink-muted" : "text-brand-strong"}`}>{SOURCE_TITLES[source]}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
        {wide && <aside aria-label="مشخصات" className="card sticky top-[89px] max-h-[calc(100dvh-113px)] overflow-y-auto p-5">{panel}</aside>}
      </div>
      <Modal open={sheet && !wide} onClose={() => setSheet(false)} title="مشخصات" shape="panel">{panel}</Modal>
    </>
  );
}

/** Two panels fit from 1280 pixels. Below that the details open in a drawer. */
function useWide() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1280px)");
    const update = () => setWide(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return wide;
}

function FieldPanel({ row, place, draft, setDraft }: { row: Row; place: Place; draft: Mapping; setDraft: (m: Mapping) => void }) {
  const kind = kindOf(place);
  const placeTitle = PLACES.find((p) => p.id === place)!.title;
  const [level, setLevel] = useState<Level>(row.model ? (read(draft, row, place, "place") ? "place" : "field") : "type");
  const current = resolved(draft, row, place);
  const own = read(draft, row, place, level);
  const options = compatible(row.field, kind);
  const covered = level === "field" && current.source === "place";
  // A two-state control is not offered for a field that may have no value.
  const dropped = kind === "form" && row.field.type === "boolean" && row.field.nullable;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-base font-semibold">{row.field.title}</h2>
        <p className="text-ink-muted">{placeTitle}، <bdi dir="ltr" className="font-mono text-xs">{row.field.type}</bdi></p>
      </div>

      {row.model && kind !== "filter" && (
        <fieldset>
          <legend className="mb-1 font-medium">دامنه تنظیم</legend>
          {([["field", KIND_TITLES[kind]], ["place", `فقط ${placeTitle}`]] as const).map(([value, title]) => (
            <label key={value} className="flex min-h-9 items-center gap-2">
              <input type="radio" name="level" className="size-4 accent-brand" checked={level === value} onChange={() => setLevel(value)} />{title}
            </label>
          ))}
        </fieldset>
      )}

      <fieldset>
        <legend className="mb-1 font-medium">کامپوننت‌های سازگار</legend>
        {options.map((key) => {
          const checked = covered ? own === key : current.key === key;
          return (
            <label key={key} className={`mb-1.5 flex min-h-10 items-start gap-2 rounded-control border px-3 py-1.5 ${checked ? "border-brand bg-brand-soft" : "border-line hover:bg-canvas"}`}>
              <input type="radio" name="component" className="mt-1.5 size-4 shrink-0 accent-brand" checked={checked} onChange={() => setDraft(write(draft, row, place, level, key))} />
              <span>
                {componentInfo(key).title}
                {componentInfo(key).note && <span className="block text-xs text-ink-muted">{componentInfo(key).note}</span>}
              </span>
            </label>
          );
        })}
        {covered && <Warning>برای «{placeTitle}» تنظیم ویژه‌ای ثبت شده است و این انتخاب آنجا دیده نمی‌شود.</Warning>}
        {dropped && <Warning>این فیلد می‌تواند بدون مقدار باشد. کنترل‌های دوحالته پیشنهاد نمی‌شوند تا «بدون مقدار» به «خیر» تبدیل نشود.</Warning>}
      </fieldset>

      <div>
        <h3 className="mb-1 font-medium">پیش‌نمایش</h3>
        <Preview field={row.field} component={current.key} kind={kind} />
      </div>

      <div>
        <Button disabled={!own} onClick={() => setDraft(write(draft, row, place, level, undefined))}><RotateCcw size={17} aria-hidden />بازگشت به پیش‌فرض</Button>
        <p className="mt-2 text-xs text-ink-muted">منبع انتخاب فعلی: {SOURCE_TITLES[current.source]}</p>
      </div>
    </div>
  );
}

function Warning({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 flex items-start gap-2 text-xs text-warning"><TriangleAlert size={15} className="mt-0.5 shrink-0" aria-hidden />{children}</p>;
}

function Preview({ field, component, kind }: { field: Field; component: ComponentKey; kind: Kind }) {
  const [value, setValue] = useState<Value>(() => sampleValue(field));
  const [filter, setFilter] = useState("");
  const shown = { ...field, component };
  return (
    // Tall enough for the open calendar, so the panel does not cut it off.
    <div data-testid="preview" className={`rounded-control border border-dashed border-line-strong p-3 ${component.includes("date") && kind !== "display" ? "min-h-[26rem]" : ""}`}>
      {kind === "display" && <FieldValue field={shown} value={value} />}
      {kind === "form" && <FieldInput field={shown} value={value} onChange={setValue} aria-label={`پیش‌نمایش ${field.title}`} />}
      {kind === "filter" && (component === "filter.none" ? <span className="text-ink-muted">این نوع داده فیلتر ندارد.</span> : <FilterInput field={shown} value={filter} onChange={setFilter} />)}
    </div>
  );
}
