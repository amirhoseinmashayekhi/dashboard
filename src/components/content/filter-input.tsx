"use client";

import { useId } from "react";
import type { ResolvedField } from "@/lib/types";
import { DateInput } from "../fields/date-input";
import { NumberInput } from "../fields/field-input";

/** One filter in the list toolbar. Ranges travel as "from..to", and either side may be empty. */
export function FilterInput({ field, value, onChange }: { field: ResolvedField; value: string; onChange: (value: string) => void }) {
  const id = useId();
  const [from = "", to = ""] = value.split("..");
  const range = (a: string, b: string) => onChange(a || b ? `${a}..${b}` : "");
  const label = <span id={id} className="mb-1 block text-xs text-ink-muted">{field.title}</span>;

  switch (field.component) {
    case "filter.date-range": {
      // Half-typed dates wait until they are complete.
      const send = (part: string | null, side: "from" | "to") => {
        if (part && !/^\d{4}-\d{2}-\d{2}$/.test(part)) return;
        if (side === "from") range(part ?? "", to);
        else range(from, part ?? "");
      };
      return (
        <div role="group" aria-labelledby={id} className="w-full sm:w-80">
          {label}
          <div className="flex items-center gap-2">
            <DateInput aria-label={`${field.title} از`} value={from || null} onChange={(v) => send(v, "from")} />
            <span className="text-ink-muted">تا</span>
            <DateInput aria-label={`${field.title} تا`} value={to || null} onChange={(v) => send(v, "to")} />
          </div>
        </div>
      );
    }
    case "filter.number-range":
      return (
        <div role="group" aria-labelledby={id} className="w-full sm:w-56">
          {label}
          <div className="flex items-center gap-2">
            <NumberInput aria-label={`${field.title} از`} value={from} onChange={(v) => range(v ?? "", to)} />
            <span className="text-ink-muted">تا</span>
            <NumberInput aria-label={`${field.title} تا`} value={to} onChange={(v) => range(from, v ?? "")} />
          </div>
        </div>
      );
    case "filter.text":
      return <label className="w-full sm:w-44">{label}<input className="control" value={value} onChange={(e) => onChange(e.target.value)} /></label>;
    default: {
      const options = field.component === "filter.boolean"
        ? [{ value: "true", label: "بله" }, { value: "false", label: "خیر" }, ...(field.nullable ? [{ value: "null", label: "بدون مقدار" }] : [])]
        : (field.choices ?? []);
      return (
        <label className="w-full sm:w-40">
          {label}
          <select className="control" value={value} onChange={(e) => onChange(e.target.value)}>
            <option value="">همه</option>
            {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
      );
    }
  }
}
