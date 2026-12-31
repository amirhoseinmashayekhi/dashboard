"use client";

import { FlaskConical, Menu as MenuGlyph, PanelRight, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { MenuNode } from "@/lib/types";
import { IconButton } from "../ui/button";
import { Modal } from "../ui/modal";
import { MenuIcon } from "./icons";
import { Nav } from "./nav";

type Props = {
  site: { title: string; subtitle: string };
  menus: MenuNode[];
  viewer: string;
  groups: { id: string; title: string }[];
  switchGroup: (form: FormData) => Promise<void>;
  children: React.ReactNode;
};

export function Shell({ site, menus, viewer, groups, switchGroup, children }: Props) {
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // e.code, because the K key gives another letter on a Persian keyboard.
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyK") {
        e.preventDefault();
        setDrawer(false);
        setSearching(true);
      }
    };
    // The drawer belongs to narrow screens. Close it when the window grows past them.
    const wide = window.matchMedia("(min-width: 1024px)");
    const onWide = () => wide.matches && setDrawer(false);
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, []);

  const brand = (
    <div className="min-w-0">
      <p className="truncate text-base leading-6 font-bold">{site.title}</p>
      <p className="truncate text-xs text-ink-muted">{site.subtitle}</p>
    </div>
  );

  return (
    <div className="flex min-h-dvh">
      <a href="#main" className="sr-only z-30 rounded-control bg-surface p-3 focus:not-sr-only focus:fixed focus:start-3 focus:top-3">رفتن به محتوای صفحه</a>
      {!collapsed && (
        <aside data-testid="sidebar" className="sticky top-0 hidden h-dvh w-72 shrink-0 flex-col border-e border-line bg-surface lg:flex">
          <div className="flex h-[65px] shrink-0 items-center border-b border-line px-5">{brand}</div>
          <div className="grow overflow-y-auto p-3"><Nav menus={menus} /></div>
        </aside>
      )}

      <div className="flex min-w-0 grow flex-col">
        <header className="sticky top-0 z-20 flex h-[65px] shrink-0 items-center gap-2 border-b border-line bg-surface px-4 md:px-5 lg:px-6">
          <IconButton label="باز کردن منو" className="lg:hidden" onClick={() => setDrawer(true)}><MenuGlyph size={20} aria-hidden /></IconButton>
          <IconButton label={collapsed ? "نمایش منو" : "جمع کردن منو"} aria-expanded={!collapsed} className="max-lg:hidden" onClick={() => setCollapsed(!collapsed)}>
            <PanelRight size={20} aria-hidden />
          </IconButton>
          <button type="button" onClick={() => setSearching(true)} aria-label="جست‌وجو در منو"
            className="flex h-10 items-center gap-2 rounded-control px-2.5 text-ink-muted hover:bg-canvas md:w-64 md:border md:border-line md:px-3">
            <Search size={18} aria-hidden />
            <span className="hidden md:inline">جست‌وجو در منو</span>
            <kbd dir="ltr" className="ms-auto hidden font-sans text-xs md:inline">Ctrl K</kbd>
          </button>
          <form action={switchGroup} className="ms-auto">
            <label className="flex items-center gap-2 text-xs text-ink-muted">
              <span className="hidden sm:inline">نمایش به عنوان</span>
              <select name="group" aria-label="نمایش به عنوان" defaultValue={viewer} key={viewer}
                onChange={(e) => e.currentTarget.form?.requestSubmit()} className="control w-36 text-sm">
                {groups.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
              </select>
            </label>
          </form>
        </header>
        <p className="flex items-center gap-2 bg-warning-soft px-4 py-1.5 text-xs text-warning md:px-5 lg:px-6">
          <FlaskConical size={16} className="shrink-0" aria-hidden />
          داده‌ها ساختگی‌اند و ورود کاربر هنوز ساخته نشده است.
        </p>
        <main id="main" tabIndex={-1} className="min-w-0 grow p-4 outline-none md:p-5 lg:p-6">{children}</main>
      </div>

      <Modal open={drawer} onClose={() => setDrawer(false)} title={site.title} shape="drawer">
        <Nav menus={menus} onNavigate={() => setDrawer(false)} />
      </Modal>
      <Modal open={searching} onClose={() => setSearching(false)} title="جست‌وجو در منو">
        <MenuSearch menus={menus} onDone={() => setSearching(false)} />
      </Modal>
    </div>
  );
}

type Target = { id: string; title: string; icon: string; href: string; path: string };
const flatten = (nodes: MenuNode[], parents: string[] = []): Target[] =>
  nodes.flatMap((n) => [
    ...(n.href ? [{ id: n.id, title: n.title, icon: n.icon, href: n.href, path: parents.join("، ") }] : []),
    ...flatten(n.children, [...parents, n.title]),
  ]);

/** Searches only the menus the server already sent, so it cannot show a page that is not allowed. */
function MenuSearch({ menus, onDone }: { menus: MenuNode[]; onDone: () => void }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const found = flatten(menus).filter((t) => `${t.title} ${t.path}`.includes(text.trim()));
  const go = (href: string) => {
    onDone();
    router.push(href);
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (found[0]) go(found[0].href); }}>
      <input autoFocus type="search" value={text} onChange={(e) => setText(e.target.value)} aria-label="نام صفحه" placeholder="نام صفحه" className="control" />
      <ul className="mt-3 flex max-h-80 flex-col gap-1 overflow-y-auto">
        {found.map((t) => (
          <li key={t.id}>
            <button type="button" onClick={() => go(t.href)} className="flex min-h-10 w-full items-center gap-3 rounded-control px-3 py-1.5 text-start hover:bg-canvas">
              <MenuIcon name={t.icon} />
              <span className="grow">{t.title}</span>
              <span className="text-xs text-ink-muted">{t.path}</span>
            </button>
          </li>
        ))}
        {found.length === 0 && <li className="p-3 text-ink-muted">صفحه‌ای با این نام پیدا نشد.</li>}
      </ul>
    </form>
  );
}
