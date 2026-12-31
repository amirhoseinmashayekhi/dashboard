"use client";

import { X } from "lucide-react";
import { useState, type Ref } from "react";
import { formatNumber, normalizeNumber, toPersianDigits } from "@/lib/digits";
import type { ResolvedField, Value } from "@/lib/types";
import { DateInput, DateTimeInput, TimeInput, type InputProps } from "./date-input";

type Props = InputProps & { field: ResolvedField; value: Value; onChange: (value: Value) => void; inputRef?: Ref<HTMLElement> };

/** The form half of the component list. The key comes from settings, the code only from here. */
export function FieldInput({ field, value, onChange, inputRef, ...rest }: Props) {
  const text = value === null || Array.isArray(value) ? "" : String(value);
  const input = inputRef as Ref<HTMLInputElement>;
  const choices = field.choices ?? [];

  switch (field.component) {
    case "form.select":
      return (
        <select {...rest} ref={inputRef as Ref<HTMLSelectElement>} value={text} onChange={(e) => onChange(e.target.value || null)} className="control">
          <option value="">{field.required ? "انتخاب کنید" : "بدون مقدار"}</option>
          {choices.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      );
    case "form.radio":
      return <Radios {...rest} name={field.name} inputRef={input} value={text} onChange={onChange} options={choices} />;
    case "form.boolean-choice":
      return (
        <Radios {...rest} name={field.name} inputRef={input} value={value === null ? "null" : text}
          onChange={(v) => onChange(v === "null" ? null : v === "true")}
          options={[{ value: "true", label: "بله" }, { value: "false", label: "خیر" }, ...(field.nullable ? [{ value: "null", label: "بدون مقدار" }] : [])]} />
      );
    case "form.checkbox":
    case "form.switch":
      return (
        <label className="inline-flex min-h-10 items-center gap-3">
          <input {...rest} ref={input} type="checkbox" role={field.component === "form.switch" ? "switch" : undefined}
            checked={value === true} onChange={(e) => onChange(e.target.checked)}
            className={field.component === "form.checkbox" ? "size-5 accent-brand"
              : "relative h-6 w-11 appearance-none rounded-full bg-line-strong transition-colors before:absolute before:start-0.5 before:top-0.5 before:size-5 before:rounded-full before:bg-white before:transition-[inset-inline-start] checked:bg-brand checked:before:start-[1.375rem]"} />
          <span>{value === true ? "بله" : "خیر"}</span>
        </label>
      );
    case "form.textarea":
      return <textarea {...rest} ref={inputRef as Ref<HTMLTextAreaElement>} value={text} dir="auto" onChange={(e) => onChange(e.target.value)} className="control h-[102px] min-h-[102px] resize-y py-2 text-start" />;
    case "form.json":
      return <textarea {...rest} ref={inputRef as Ref<HTMLTextAreaElement>} value={text} dir="ltr" spellCheck={false} onChange={(e) => onChange(e.target.value)} className="control h-[102px] min-h-[102px] resize-y py-2 font-mono text-start" />;
    case "form.number":
    case "form.amount":
      return <NumberInput {...rest} inputRef={input} value={text} onChange={onChange} unit={field.component === "form.amount" ? "تومان" : undefined} />;
    case "form.date-picker":
    case "form.date-text":
      return <DateInput {...rest} inputRef={input} value={text || null} onChange={onChange} popup={field.component === "form.date-picker"} />;
    case "form.datetime-picker":
      return <DateTimeInput {...rest} inputRef={input} value={text || null} onChange={onChange} instant={field.type === "timestamp"} />;
    case "form.time":
      return <TimeInput {...rest} inputRef={input} value={text || null} onChange={onChange} />;
    case "form.tags":
      return <TagsInput {...rest} inputRef={input} value={Array.isArray(value) ? value : []} onChange={onChange} />;
    case "form.readonly-id":
      return <input {...rest} ref={input} readOnly dir="ltr" value={text} className="control bg-canvas text-end" />;
    case "form.secret":
      return <input {...rest} ref={input} type="password" autoComplete="new-password" dir="ltr" value={text} onChange={(e) => onChange(e.target.value || null)} className="control text-end" />;
    case "form.unsupported":
      return <p className="rounded-control bg-warning-soft px-3 py-2 text-warning">ویرایش این نوع داده هنوز فعال نیست.</p>;
    default:
      return <input {...rest} ref={input} value={text} dir={field.technical ? "ltr" : "auto"} onChange={(e) => onChange(e.target.value)} className={`control ${field.technical ? "text-end" : "text-start"}`} />;
  }
}

function Radios({ options, value, onChange, name, inputRef, id, onBlur, ...rest }: InputProps & {
  options: { value: string; label: string }[]; value: string; onChange: (v: string) => void; name: string; inputRef?: Ref<HTMLInputElement>;
}) {
  return (
    <div id={id} role="radiogroup" {...rest} className="flex min-h-10 flex-wrap items-center gap-x-5 gap-y-1">
      {options.map((o, i) => (
        <label key={o.value} className="inline-flex items-center gap-2">
          <input ref={i === 0 ? inputRef : undefined} type="radio" name={name} checked={value === o.value} onBlur={onBlur} onChange={() => onChange(o.value)} className="size-4 accent-brand" />
          {o.label}
        </label>
      ))}
    </div>
  );
}

/** Keeps plain Latin text as the value. Thousands are grouped only when the field is not being edited. */
export function NumberInput({ value, onChange, unit, inputRef, onBlur, ...rest }: InputProps & {
  value: string; onChange: (v: string | null) => void; unit?: string; inputRef?: Ref<HTMLInputElement>;
}) {
  const [editing, setEditing] = useState(false);
  return (
    <div className="relative">
      <input {...rest} ref={inputRef} dir="ltr" inputMode="decimal" autoComplete="off" value={editing ? toPersianDigits(value).replace(".", "٫") : formatNumber(value)}
        onFocus={() => setEditing(true)} onBlur={() => { setEditing(false); onBlur?.(); }}
        onChange={(e) => onChange(normalizeNumber(e.target.value) || null)} className={`control text-end ${unit ? "pl-16" : ""}`} />
      {unit && <span className="pointer-events-none absolute left-3 top-2 text-ink-muted">{unit}</span>}
    </div>
  );
}

function TagsInput({ value, onChange, inputRef, onBlur, ...rest }: InputProps & { value: string[]; onChange: (v: string[]) => void; inputRef?: Ref<HTMLInputElement> }) {
  const [text, setText] = useState("");
  const add = () => {
    // Commas separate the values in Directus, so one tag cannot contain them.
    const next = text.split(/[,،]/).map((t) => t.trim()).filter((t) => t && !value.includes(t));
    if (next.length) onChange([...value, ...new Set(next)]);
    setText("");
  };
  return (
    <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-control border border-line-strong bg-surface p-1.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand">
      {value.map((tag) => (
        <span key={tag} className="inline-flex items-center gap-1 rounded-lg bg-brand-soft ps-2 text-brand-strong">
          {tag}
          <button type="button" aria-label={`حذف برچسب ${tag}`} onClick={() => onChange(value.filter((t) => t !== tag))} className="grid size-7 place-items-center rounded-lg hover:bg-surface"><X size={14} aria-hidden /></button>
        </span>
      ))}
      <input {...rest} ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} onBlur={() => { add(); onBlur?.(); }}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); add(); }
          if (e.key === "Backspace" && !text) onChange(value.slice(0, -1));
        }}
        className="h-7 min-w-28 grow bg-transparent px-1 outline-none" />
    </div>
  );
}
