import "server-only";
import { switchSampleGroup } from "@/app/actions";
import type { MenuNode } from "@/lib/types";
import { menuTree } from "@/services/access";
import { getConfig } from "@/services/source";
import { getViewer } from "@/services/viewer";
import { Shell } from "./shell";

const ADMIN_MENU: MenuNode = {
  id: "admin", title: "مدیریت ساختار", icon: "mapping",
  children: [{ id: "admin-mapping", title: "نگاشت کامپوننت", icon: "mapping", href: "/admin/mapping", children: [] }],
};

export async function AppShell({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  const { site, menus, groups } = getConfig();
  return (
    <Shell site={site} menus={[...menuTree(viewer, menus), ...(viewer.admin ? [ADMIN_MENU] : [])]} viewer={viewer.id}
      groups={groups.map(({ id, title }) => ({ id, title }))} switchGroup={switchSampleGroup}>
      {children}
    </Shell>
  );
}
