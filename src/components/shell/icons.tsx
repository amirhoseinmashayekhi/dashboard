import { CalendarDays, Circle, Eye, FileText, Globe, List, Pencil, SlidersHorizontal, type LucideIcon } from "lucide-react";

/** Menu settings name an icon by key. An unknown key gets a plain circle. */
const ICONS: Record<string, LucideIcon> = {
  "file-text": FileText, list: List, pencil: Pencil, eye: Eye, calendar: CalendarDays, globe: Globe, mapping: SlidersHorizontal,
};

export function MenuIcon({ name }: { name: string }) {
  const Icon = Object.hasOwn(ICONS, name) ? ICONS[name] : Circle;
  return <Icon size={18} className="shrink-0" aria-hidden />;
}
