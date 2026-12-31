"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { MenuNode } from "@/lib/types";
import { MenuIcon } from "./icons";

const isCurrent = (path: string, href?: string) => !!href && (path === href || path.startsWith(`${href}/`));
const contains = (node: MenuNode, path: string): boolean => node.children.some((c) => isCurrent(path, c.href) || contains(c, path));

export function Nav({ menus, onNavigate }: { menus: MenuNode[]; onNavigate?: () => void }) {
  return (
    <nav aria-label="منوی اصلی">
      <Items nodes={menus} onNavigate={onNavigate} />
    </nav>
  );
}

function Items({ nodes, onNavigate }: { nodes: MenuNode[]; onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <ul className="flex flex-col gap-1">
      {nodes.map((node) => {
        const current = isCurrent(path, node.href);
        const link = node.href && (
          <Link href={node.href} onClick={onNavigate} aria-current={current ? "page" : undefined}
            className={`flex min-h-10 items-center gap-3 rounded-control px-3 py-1.5 ${current ? "bg-brand-soft font-semibold text-brand-strong" : "hover:bg-canvas"}`}>
            <MenuIcon name={node.icon} />
            <span className="min-w-0">{node.title}</span>
          </Link>
        );
        if (node.children.length === 0) return <li key={node.id}>{link}</li>;
        const inside = contains(node, path);
        return (
          <li key={node.id}>
            {link}
            <details open className="group">
              <summary className={`flex min-h-10 list-none items-center gap-3 rounded-control px-3 py-1.5 hover:bg-canvas [&::-webkit-details-marker]:hidden ${inside ? "font-semibold" : ""}`}>
                <MenuIcon name={node.icon} />
                <span className="min-w-0 grow">{node.title}</span>
                <ChevronDown size={16} className="shrink-0 text-ink-muted transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <div className="mt-1 ps-4"><Items nodes={node.children} onNavigate={onNavigate} /></div>
            </details>
          </li>
        );
      })}
    </ul>
  );
}
