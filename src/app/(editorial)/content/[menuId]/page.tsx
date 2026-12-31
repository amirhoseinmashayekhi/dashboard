import type { Metadata } from "next";
import { ContentList } from "@/components/content/list";
import { NoAccess } from "@/components/ui/states";
import { listContent } from "@/services/content";
import { getViewer } from "@/services/viewer";

export const metadata: Metadata = { title: "فهرست" };

type Props = { params: Promise<{ menuId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ params, searchParams }: Props) {
  const { menuId } = await params;
  const raw = await searchParams;
  const one = (name: string) => (typeof raw[name] === "string" ? raw[name] : "");
  const state = {
    search: one("q"),
    sort: one("sort"),
    descending: one("dir") === "desc",
    filters: Object.fromEntries(Object.keys(raw).filter((k) => k.startsWith("f.")).map((k) => [k.slice(2), one(k)])),
  };
  const view = listContent(await getViewer(), menuId, { ...state, page: Number.parseInt(one("page"), 10) || 1 });
  if (!view) return <NoAccess />;
  // The key gives each menu its own search box and column choice.
  return <ContentList key={menuId} view={view} state={state} saved={one("saved") === "1"} />;
}
