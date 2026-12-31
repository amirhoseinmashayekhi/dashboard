import { redirect } from "next/navigation";
import type { MenuNode } from "@/lib/types";
import { menuTree } from "@/services/access";
import { getConfig } from "@/services/source";
import { getViewer } from "@/services/viewer";

const firstPage = (nodes: MenuNode[]): string | undefined => {
  for (const node of nodes) {
    const href = node.href ?? firstPage(node.children);
    if (href) return href;
  }
};

export default async function Home() {
  const viewer = await getViewer();
  redirect(firstPage(menuTree(viewer, getConfig().menus)) ?? "/no-access");
}
