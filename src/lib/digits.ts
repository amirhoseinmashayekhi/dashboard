const PERSIAN = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC = "٠١٢٣٤٥٦٧٨٩";

/** For display only. Never apply it to ids, keys, URLs or other technical values. */
export function toPersianDigits(value: string | number): string {
  return String(value).replace(/[0-9]/g, (d) => PERSIAN[Number(d)]);
}

export function toLatinDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String(PERSIAN.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(ARABIC.indexOf(d)));
}

/** Turns typed numeric text into plain Latin text: "۱۲٬۵۰۰٫۵" becomes "12500.5". */
export function normalizeNumber(value: string): string {
  return toLatinDigits(value)
    .replace(/[٬,،\s\u200c]/g, "")
    .replace(/٫/g, ".")
    .replace(/[−–]/g, "-");
}

/** Groups thousands by text, so bigInteger and decimal values keep every digit. */
export function formatNumber(value: string | number): string {
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(String(value));
  if (!match) return toPersianDigits(value);
  const [, sign, whole, fraction] = match;
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, "٬");
  return toPersianDigits((sign ? "\u200e−" : "") + grouped + (fraction ? `٫${fraction}` : ""));
}
