"use client";

import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Columns3, Eye, Lock, Pencil, Plus, Search, SlidersHorizontal, Trash2 } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { deleteRecord } from "@/app/actions";
import { toPersianDigits } from "@/lib/digits";
import type { DataRecord } from "@/lib/types";
import type { ListView } from "@/services/content";
import { FieldValue } from "../fields/field-value";
import { Button, buttonClass, ButtonLink, IconButton } from "../ui/button";
import { Notice, StateMessage } from "../ui/message";
import { Modal } from "../ui/modal";
import { PageHeader } from "../ui/page-header";
import { Dropdown } from "./dropdown";
import { FilterInput } from "./filter-input";

type State = { search: string; sort: string; descending: boolean; filters: Record<string, string> };

/** Search, filters, sorting and paging live in the address, and the server does the work. */
export function ContentList({ view, state, saved }: { view: ListView; state: State; saved: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [hidden, setHidden] = useState<string[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [removing, setRemoving] = useState<DataRecord | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "danger"; text: string } | null>(
    saved ? { tone: "success", text: "تغییرات ذخیره شد." } : null,
  );
  const [search, setSearch] = useState(state.search);
  const [filters, setFilters] = useState(state.filters);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const query = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    next.delete("saved");
    if (!("page" in changes)) next.delete("page");
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    const text = next.toString();
    return text ? `${path}?${text}` : path;
  };
  const go = (changes: Record<string, string>) => startTransition(() => router.replace(query(changes), { scroll: false }));
  const goSoon = (nextSearch: string, nextFilters: Record<string, string>) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(
      () => go({ q: nextSearch.trim(), ...Object.fromEntries(view.filters.map((f) => [`f.${f.name}`, nextFilters[f.name] ?? ""])) }), 300,
    );
  };
  const clear = () => {
    clearTimeout(timer.current);
    setSearch("");
    setFilters({});
    go({ q: "", ...Object.fromEntries(view.filters.map((f) => [`f.${f.name}`, ""])) });
  };

  const filtered = !!search || Object.values(filters).some(Boolean);
  const columns = view.columns.filter((c) => !hidden.includes(c.name));
  const rest = columns.filter((c) => c.name !== view.titleField);
  const hrefOf = (row: DataRecord) => `/content/${view.menuId}/${row.id}`;
  const titleOf = (row: DataRecord) => String(row[view.titleField] ?? view.itemTitle);

  const actions = (row: DataRecord) => (
    <div className="flex justify-end">
      <Link href={hrefOf(row)} aria-label={`${view.can.update ? "ویرایش" : "مشاهده"} ${titleOf(row)}`} title={view.can.update ? "ویرایش" : "مشاهده"}
        className="grid size-10 place-items-center rounded-control text-ink-muted hover:bg-brand-soft hover:text-brand-strong">
        {view.can.update ? <Pencil size={17} aria-hidden /> : <Eye size={17} aria-hidden />}
      </Link>
      {view.can.delete && (
        <IconButton label={`حذف ${titleOf(row)}`} onClick={() => setRemoving(row)} className="hover:bg-danger-soft hover:text-danger"><Trash2 size={17} aria-hidden /></IconButton>
      )}
    </div>
  );

  const remove = async () => {
    if (!removing) return;
    const result = await deleteRecord(view.menuId, removing.id);
    setRemoving(null);
    setNotice(result.ok ? { tone: "success", text: `«${titleOf(removing)}» حذف شد.` } : { tone: "danger", text: result.message });
    router.refresh();
  };

  return (
    <>
      <PageHeader title={view.title}
        description={view.fixedFilter.length > 0 && (
          <span className="inline-flex items-center gap-1.5"><Lock size={14} aria-hidden />فیلتر ثابت این منو: {view.fixedFilter.join("، ")}</span>
        )}
        actions={view.can.create && <ButtonLink look="primary" href={`/content/${view.menuId}/new`}><Plus size={18} aria-hidden />ثبت {view.itemTitle}</ButtonLink>} />

      {notice && <div className="mb-4"><Notice tone={notice.tone}>{notice.text}</Notice></div>}

      <section className="card" aria-label={view.title}>
        <div className="flex flex-wrap items-end gap-3 border-b border-line p-4">
          <label className="relative w-full sm:w-64">
            <span className="mb-1 block text-xs text-ink-muted">جست‌وجو</span>
            <Search size={17} className="pointer-events-none absolute start-3 bottom-[11px] text-ink-muted" aria-hidden />
            <input type="search" value={search} onChange={(e) => { setSearch(e.target.value); goSoon(e.target.value, filters); }} className="control ps-9" />
          </label>
          {view.filters.length > 0 && (
            <Button className="md:hidden" aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}><SlidersHorizontal size={17} aria-hidden />فیلترها</Button>
          )}
          <div className={showFilters ? "contents" : "hidden md:contents"}>{view.filters.map((f) => (
            <FilterInput key={f.name} field={f} value={filters[f.name] ?? ""}
              onChange={(value) => { const next = { ...filters, [f.name]: value }; setFilters(next); goSoon(search, next); }} />
          ))}</div>
          <div className="ms-auto flex gap-2">
            {filtered && view.total > 0 && <Button look="quiet" onClick={clear}>پاک کردن فیلترها</Button>}
            <div className="hidden md:block">
              <Dropdown label={<><Columns3 size={17} aria-hidden />ستون‌ها</>}>
                {view.columns.filter((c) => c.name !== view.titleField).map((c) => (
                  <label key={c.name} className="flex min-h-9 items-center gap-2 rounded-lg px-2 hover:bg-canvas">
                    <input type="checkbox" className="size-4 accent-brand" checked={!hidden.includes(c.name)}
                      onChange={(e) => setHidden(e.target.checked ? hidden.filter((h) => h !== c.name) : [...hidden, c.name])} />
                    {c.title}
                  </label>
                ))}
              </Dropdown>
            </div>
          </div>
        </div>

        <div aria-busy={pending} className={pending ? "opacity-60" : undefined}>
          {view.total === 0 ? (
            <StateMessage kind="empty" title={filtered ? "نتیجه‌ای پیدا نشد" : `هنوز ${view.itemTitle}ی ثبت نشده است`}
              action={filtered && <Button onClick={clear}>پاک کردن فیلترها</Button>} />
          ) : (
            <>
              <div className="relative hidden overflow-x-auto md:block" role="region" aria-label={`جدول ${view.title}`} tabIndex={0}>
                <table className="w-full text-start">
                  <thead className="bg-canvas text-xs text-ink-muted">
                    <tr>
                      {columns.map((c) => {
                        const active = state.sort === c.name;
                        const Icon = !active ? ArrowUpDown : state.descending ? ArrowDown : ArrowUp;
                        return (
                          <th key={c.name} scope="col" aria-sort={active ? (state.descending ? "descending" : "ascending") : undefined} className="px-2 py-1 text-start font-medium first:ps-3">
                            <button type="button" onClick={() => go({ sort: active && state.descending ? "" : c.name, dir: active && !state.descending ? "desc" : "" })}
                              className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 whitespace-nowrap hover:text-ink">
                              {c.title}<Icon size={14} className={active ? "text-brand" : "opacity-50"} aria-hidden />
                            </button>
                          </th>
                        );
                      })}
                      <th scope="col" className="sticky end-0 border-s border-line bg-canvas px-4 text-end font-medium">عملیات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {view.rows.map((row) => (
                      <tr key={row.id} className="border-t border-line hover:bg-canvas/60">
                        {columns.map((c) => (
                          <td key={c.name} className={`px-4 py-2 first:ps-5 ${c.name === view.titleField ? "min-w-64" : ""}`}>
                            {c.name === view.titleField
                              ? <Link href={hrefOf(row)} className="font-medium hover:text-brand-strong hover:underline">{titleOf(row)}</Link>
                              : <FieldValue field={c} value={row[c.name]} />}
                          </td>
                        ))}
                        <td className="sticky end-0 border-s border-line bg-surface px-2 py-1">{actions(row)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className="divide-y divide-line md:hidden">
                {view.rows.map((row) => (
                  <li key={row.id} className="p-4">
                    <div className="flex items-start gap-2">
                      <Link href={hrefOf(row)} className="min-w-0 grow pt-1.5 font-medium [overflow-wrap:anywhere]">{titleOf(row)}</Link>
                      {actions(row)}
                    </div>
                    <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">
                      {rest.map((c) => (
                        <div key={c.name} className="min-w-0">
                          <dt className="text-xs text-ink-muted">{c.title}</dt>
                          <dd className="[&_*]:whitespace-normal [overflow-wrap:anywhere]"><FieldValue field={c} value={row[c.name]} /></dd>
                        </div>
                      ))}
                    </dl>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        {view.total > 0 && (
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-ink-muted">
            <p role="status">{toPersianDigits(view.total)} {view.itemTitle}</p>
            {view.pageCount > 1 && (
              <nav aria-label="صفحه‌بندی" className="flex items-center gap-2">
                <PageLink href={query({ page: String(view.page - 1) })} disabled={view.page <= 1} label="صفحه قبل"><ChevronRight size={18} aria-hidden /></PageLink>
                <span>صفحه {toPersianDigits(view.page)} از {toPersianDigits(view.pageCount)}</span>
                <PageLink href={query({ page: String(view.page + 1) })} disabled={view.page >= view.pageCount} label="صفحه بعد"><ChevronLeft size={18} aria-hidden /></PageLink>
              </nav>
            )}
          </footer>
        )}
      </section>

      <Modal open={!!removing} onClose={() => setRemoving(null)} title={`حذف ${view.itemTitle}`}>
        <p>«{removing && titleOf(removing)}» حذف شود؟ این کار برگشت‌پذیر نیست.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setRemoving(null)}>انصراف</Button>
          <Button look="danger" onClick={remove}>حذف</Button>
        </div>
      </Modal>
    </>
  );
}

function PageLink({ href, disabled, label, children }: { href: string; disabled: boolean; label: string; children: React.ReactNode }) {
  if (disabled) return <span aria-hidden className={buttonClass("secondary", "px-2.5 opacity-40")}>{children}</span>;
  return <Link href={href} aria-label={label} className={buttonClass("secondary", "px-2.5")}>{children}</Link>;
}
