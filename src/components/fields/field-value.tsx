import { formatNumber, toPersianDigits } from "@/lib/digits";
import { formatIsoDate, instantToTehran } from "@/lib/jalali";
import type { ResolvedField, Value } from "@/lib/types";

const TONES = {
  neutral: "bg-canvas text-ink-muted ring-1 ring-line",
  info: "bg-brand-soft text-brand-strong",
  warning: "bg-warning-soft text-warning",
  success: "bg-success-soft text-success",
};
const CHIP = "inline-block rounded-lg px-2 py-0.5 text-xs whitespace-nowrap";
const Missing = () => <span className="text-ink-muted">بدون مقدار</span>;

/** The display half of the component list, for tables and details. Text is never treated as HTML. */
export function FieldValue({ field, value }: { field: ResolvedField; value: Value }) {
  if (field.component === "display.hidden") return <span className="text-ink-muted">پنهان</span>;
  if (value === null || value === "" || (Array.isArray(value) && value.length === 0)) return <Missing />;
  const text = String(value);
  const choice = field.choices?.find((c) => c.value === value);

  switch (field.component) {
    case "display.badge":
      return <span className={`${CHIP} ${TONES[choice?.tone ?? "info"]}`}>{choice?.label ?? text}</span>;
    case "display.boolean":
      return <span className={`${CHIP} ${value === true ? TONES.success : TONES.neutral}`}>{value === true ? "بله" : "خیر"}</span>;
    case "display.number":
      return <span className="whitespace-nowrap">{formatNumber(text)}</span>;
    case "display.amount":
      return <span className="whitespace-nowrap">{formatNumber(text)} تومان</span>;
    case "display.date":
      return <span className="whitespace-nowrap">{formatIsoDate(text)}</span>;
    case "display.datetime":
    case "display.datetime-date": {
      const wall = field.type === "timestamp" ? instantToTehran(text) : { date: text.slice(0, 10), time: text.slice(11, 19) };
      if (!wall) return <Missing />;
      return (
        <span className="whitespace-nowrap">
          {formatIsoDate(wall.date)}
          {field.component === "display.datetime" && `، ساعت ${toPersianDigits(wall.time.slice(0, 5))}`}
        </span>
      );
    }
    case "display.time":
      return <span>{toPersianDigits(text.replace(/^(\d{2}:\d{2}):00$/, "$1"))}</span>;
    case "display.code":
      return <bdi dir="ltr" className="font-mono text-[13px] [overflow-wrap:anywhere]">{text}</bdi>;
    case "display.tags":
      return <span className="flex flex-wrap gap-1">{(Array.isArray(value) ? value : [text]).map((t) => <span key={t} className={`${CHIP} ${TONES.info}`}>{t}</span>)}</span>;
    case "display.excerpt":
      return <span dir="auto" className="line-clamp-2">{text}</span>;
    default:
      return <span dir="auto" className="whitespace-pre-line [overflow-wrap:anywhere]">{choice?.label ?? text}</span>;
  }
}
