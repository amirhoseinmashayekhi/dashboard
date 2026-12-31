"use client";

import { CalendarDays } from "lucide-react";
import { useEffect, useRef, useState, type Ref } from "react";
import { toLatinDigits, toPersianDigits } from "@/lib/digits";
import { formatIsoDate, instantToTehran, isoToJalali, jalaliToIso, maskJalali, normalizeTime, parseJalali, tehranToInstant } from "@/lib/jalali";
import { Calendar } from "./calendar";

export type InputProps = {
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
  "aria-label"?: string;
  "aria-required"?: boolean;
  onBlur?: () => void;
};
type DateProps = InputProps & { value: string | null; onChange: (iso: string | null) => void; popup?: boolean; inputRef?: Ref<HTMLInputElement> };

/** The calendar is wider than a narrow field, so it moves back inside the window. */
function keepInside(element: HTMLDivElement | null) {
  if (!element) return;
  const { left } = element.getBoundingClientRect();
  if (left < 8) element.style.transform = `translateX(${8 - left}px)`;
}

/**
 * Takes and returns a plain Gregorian date ("2026-05-05"). Text that is not a full date is
 * passed on as typed, so validation can point at it instead of losing it.
 */
export function DateInput({ value, onChange, popup = true, inputRef, ...rest }: DateProps) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(value ? formatIsoDate(value) : "");
  const [seen, setSeen] = useState(value);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  // A value set from outside, such as a form reset, replaces the typed text.
  if (value !== seen) {
    setSeen(value);
    setText(value ? formatIsoDate(value) : "");
  }

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  const send = (iso: string | null) => {
    setSeen(iso);
    onChange(iso);
  };
  const type = (raw: string) => {
    // Deleting must not put the slash straight back.
    const next = raw.length < text.length ? toPersianDigits(raw) : maskJalali(raw);
    setText(next);
    const date = parseJalali(next);
    send(date ? jalaliToIso(date) : next || null);
  };
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  const pick = (iso: string | null) => {
    setText(iso ? formatIsoDate(iso) : "");
    send(iso);
    close();
  };

  return (
    <div ref={box} className="relative"
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        // Inside a modal, Escape should close only the calendar.
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
      onBlur={(e) => { if (open && e.relatedTarget && !box.current?.contains(e.relatedTarget)) setOpen(false); }}>
      <input {...rest} ref={inputRef} value={text} onChange={(e) => type(e.target.value)} inputMode="numeric" autoComplete="off"
        placeholder="۱۴۰۵/۰۲/۱۵" className={`control ${popup ? "pe-11" : ""}`} />
      {popup && (
        <button ref={button} type="button" aria-label="باز کردن تقویم" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)}
          className="absolute end-1 top-1 grid size-8 place-items-center rounded-lg text-ink-muted hover:bg-canvas">
          <CalendarDays size={18} aria-hidden />
        </button>
      )}
      {open && (
        <div ref={keepInside} role="dialog" aria-label="انتخاب تاریخ" className="absolute start-0 top-full z-10 mt-1 rounded-card border border-line bg-surface p-3 shadow-lg">
          <Calendar value={value ? isoToJalali(value) : null} onSelect={(d) => pick(jalaliToIso(d))} onClear={() => pick(null)} />
        </div>
      )}
    </div>
  );
}

type TimeProps = InputProps & { value: string | null; onChange: (time: string | null) => void; inputRef?: Ref<HTMLInputElement> };

/** 24-hour clock. Seconds that came from the API are kept as long as the person does not edit the time. */
export function TimeInput({ value, onChange, inputRef, ...rest }: TimeProps) {
  const type = (raw: string) => {
    const latin = toLatinDigits(raw).replace(/[^\d:]/g, "");
    const masked = !latin.includes(":") && latin.length > 2 ? `${latin.slice(0, 2)}:${latin.slice(2)}` : latin;
    onChange(masked.slice(0, 8) || null);
  };
  const shown = value && /^\d{2}:\d{2}:00$/.test(value) ? value.slice(0, 5) : value;
  return (
    <input {...rest} ref={inputRef} dir="ltr" inputMode="numeric" autoComplete="off" placeholder="۱۴:۳۰" value={toPersianDigits(shown ?? "")}
      onChange={(e) => type(e.target.value)} className="control text-end" />
  );
}

/**
 * "timestamp" is one instant, shown and entered in Tehran time and stored in UTC.
 * "dateTime" has no zone, so its clock time is stored exactly as shown.
 */
export function DateTimeInput({ value, onChange, instant, inputRef, "aria-label": label, ...rest }: DateProps & { instant: boolean }) {
  const split = (v: string | null) => {
    if (!v) return { date: null, time: null };
    if (instant) return instantToTehran(v) ?? { date: null, time: null };
    return { date: v.slice(0, 10), time: v.slice(11, 19) || null };
  };
  const [parts, setParts] = useState<{ date: string | null; time: string | null }>(split(value));
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    setParts(split(value));
  }
  const update = (next: typeof parts) => {
    setParts(next);
    const whole = /^\d{4}-\d{2}-\d{2}$/.test(next.date ?? "") && /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(next.time ?? "");
    const wall = { date: next.date ?? "", time: normalizeTime(next.time ?? "") };
    const result = !next.date && !next.time ? null : !whole ? `${next.date ?? ""} ${next.time ?? ""}` : instant ? tehranToInstant(wall) : `${wall.date}T${wall.time}`;
    setSeen(result);
    onChange(result);
  };
  return (
    <div className="grid grid-cols-[1fr_6.5rem] gap-2">
      <DateInput {...rest} aria-label={label} inputRef={inputRef} value={parts.date} onChange={(date) => update({ ...parts, date })} />
      <TimeInput aria-label="ساعت" aria-invalid={rest["aria-invalid"]} value={parts.time} onChange={(time) => update({ ...parts, time })} />
    </div>
  );
}
