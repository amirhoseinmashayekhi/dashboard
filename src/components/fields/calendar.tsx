"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toPersianDigits } from "@/lib/digits";
import {
  addDays, addMonths, firstWeekday, formatJalali, JALALI_MONTHS, JALALI_WEEKDAYS, monthLength, todayInTehran, weekday, type JalaliDate,
} from "@/lib/jalali";
import { Button, IconButton } from "../ui/button";

const same = (a: JalaliDate | null, b: JalaliDate) => !!a && a.year === b.year && a.month === b.month && a.day === b.day;

export function Calendar({ value, onSelect, onClear }: { value: JalaliDate | null; onSelect: (d: JalaliDate) => void; onClear?: () => void }) {
  const [today] = useState(todayInTehran);
  const [cursor, setCursor] = useState(value ?? today);
  const grid = useRef<HTMLDivElement>(null);
  const moved = useRef(true);

  // Focus follows the arrow keys, but not the month buttons.
  useEffect(() => {
    if (moved.current) grid.current?.querySelector<HTMLElement>("[tabindex='0']")?.focus();
    moved.current = false;
  }, [cursor]);

  const show = (next: JalaliDate, focus: boolean) => {
    moved.current = focus;
    setCursor(next);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const column = weekday(cursor);
    const steps: Record<string, () => JalaliDate> = {
      // Days run right to left, so the left arrow goes to the next day.
      ArrowLeft: () => addDays(cursor, 1),
      ArrowRight: () => addDays(cursor, -1),
      ArrowDown: () => addDays(cursor, 7),
      ArrowUp: () => addDays(cursor, -7),
      Home: () => addDays(cursor, -column),
      End: () => addDays(cursor, 6 - column),
      PageUp: () => addMonths(cursor, e.shiftKey ? -12 : -1),
      PageDown: () => addMonths(cursor, e.shiftKey ? 12 : 1),
    };
    const step = steps[e.key];
    if (!step) return;
    e.preventDefault();
    show(step(), true);
  };

  const blanks = firstWeekday(cursor.year, cursor.month);
  const days = Array.from({ length: monthLength(cursor.year, cursor.month) }, (_, i) => i + 1);
  const cells: (number | null)[] = [...Array<null>(blanks).fill(null), ...days];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const firstYear = Math.min(cursor.year, today.year - 50);
  const lastYear = Math.max(cursor.year, today.year + 20);

  return (
    <div className="w-72">
      <div className="mb-2 flex items-center gap-1">
        <IconButton label="ماه قبل" onClick={() => show(addMonths(cursor, -1), false)}><ChevronRight size={18} aria-hidden /></IconButton>
        <select aria-label="ماه" className="control min-w-0 ps-2" value={cursor.month}
          onChange={(e) => show(addMonths(cursor, Number(e.target.value) - cursor.month), false)}>
          {JALALI_MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
        </select>
        <select aria-label="سال" className="control w-24 shrink-0 ps-2" value={cursor.year}
          onChange={(e) => show(addMonths(cursor, (Number(e.target.value) - cursor.year) * 12), false)}>
          {Array.from({ length: lastYear - firstYear + 1 }, (_, i) => firstYear + i).map((y) => <option key={y} value={y}>{toPersianDigits(y)}</option>)}
        </select>
        <IconButton label="ماه بعد" onClick={() => show(addMonths(cursor, 1), false)}><ChevronLeft size={18} aria-hidden /></IconButton>
      </div>
      <div ref={grid} role="grid" aria-label={`${JALALI_MONTHS[cursor.month - 1]} ${toPersianDigits(cursor.year)}`} onKeyDown={onKeyDown}>
        <div role="row" className="grid grid-cols-7 text-center text-xs text-ink-muted">
          {JALALI_WEEKDAYS.map((d) => <span key={d} role="columnheader" aria-label={d} className="py-1">{d[0]}</span>)}
        </div>
        {weeks.map((week, w) => (
          <div key={w} role="row" className="grid grid-cols-7">
            {week.map((day, c) => {
              if (day === null) return <span key={c} role="gridcell" />;
              const date = { year: cursor.year, month: cursor.month, day };
              const selected = same(value, date);
              return (
                <span key={c} role="gridcell" aria-selected={selected}>
                  <button type="button" tabIndex={day === cursor.day ? 0 : -1} aria-label={`${JALALI_WEEKDAYS[c]} ${formatJalali(date)}`}
                    aria-current={same(today, date) ? "date" : undefined} onClick={() => onSelect(date)}
                    className={`grid h-9 w-full place-items-center rounded-lg ${selected ? "bg-brand font-semibold text-white" : "hover:bg-brand-soft"} ${same(today, date) && !selected ? "font-bold text-brand-strong underline underline-offset-4" : ""}`}>
                    {toPersianDigits(day)}
                  </button>
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between border-t border-line pt-2">
        <Button look="quiet" className="px-3" onClick={() => onSelect(today)}>امروز</Button>
        {onClear && <Button look="quiet" className="px-3" onClick={onClear}>پاک کردن</Button>}
      </div>
    </div>
  );
}
