import Link from "next/link";
import type { ComponentProps } from "react";

const BASE = "inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-control px-4 font-medium whitespace-nowrap disabled:opacity-55";
const LOOKS = {
  primary: "bg-brand text-white hover:bg-brand-strong",
  secondary: "border border-line-strong bg-surface text-ink hover:bg-canvas",
  quiet: "text-ink-muted hover:bg-canvas hover:text-ink",
  danger: "bg-danger text-white hover:brightness-90",
};
type Look = keyof typeof LOOKS;

export const buttonClass = (look: Look = "secondary", extra = "") => `${BASE} ${LOOKS[look]} ${extra}`;

export function Button({ look = "secondary", className, type = "button", ...props }: ComponentProps<"button"> & { look?: Look }) {
  return <button type={type} className={buttonClass(look, className)} {...props} />;
}

export function ButtonLink({ look = "secondary", className, ...props }: ComponentProps<typeof Link> & { look?: Look }) {
  return <Link className={buttonClass(look, className as string)} {...props} />;
}

/** A square button with an icon. The label is required because the icon says nothing to a screen reader. */
export function IconButton({ label, className = "", type = "button", ...props }: ComponentProps<"button"> & { label: string }) {
  return (
    <button type={type} aria-label={label} title={label}
      className={`inline-grid size-10 shrink-0 place-items-center rounded-control text-ink-muted hover:bg-canvas hover:text-ink disabled:opacity-40 ${className}`} {...props} />
  );
}
