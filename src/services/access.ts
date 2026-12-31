import "server-only";
import type { DataRecord, Field, Group, Menu, MenuNode, Model, ModelAccess, Value } from "@/lib/types";

/** No entry for a model means no access to it. */
export const accessTo = (viewer: Group, model: string): ModelAccess | null => viewer.models[model] ?? null;

export function canOpenMenu(viewer: Group, menu: Menu): boolean {
  if (!menu.model || !accessTo(viewer, menu.model)) return false;
  return viewer.menus === "*" || viewer.menus.includes(menu.id);
}

/** Groups without an allowed child are left out. A parent loop never reaches the root, so it is left out too. */
export function menuTree(viewer: Group, menus: Menu[], parent?: string): MenuNode[] {
  return menus
    .filter((m) => m.parent === parent)
    .map((m) => ({
      id: m.id,
      title: m.title,
      icon: m.icon,
      href: canOpenMenu(viewer, m) ? `/content/${m.id}` : undefined,
      children: menuTree(viewer, menus, m.id),
    }))
    .filter((node) => node.href || node.children.length > 0);
}

const allowed = (list: string[] | "*", name: string) => list === "*" || list.includes(name);

export function readableFields(model: Model, access: ModelAccess): Field[] {
  // A hash is never sent to the browser, whatever the settings say.
  return model.fields.filter((f) => allowed(access.read, f.name) && f.type !== "hash");
}

export function writableFields(model: Model, access: ModelAccess): Field[] {
  return model.fields.filter((f) => !f.readonly && allowed(access.write, f.name));
}

export function project(record: DataRecord, fields: Field[]): DataRecord {
  const result: DataRecord = { id: record.id };
  for (const field of fields) result[field.name] = record[field.name] ?? null;
  return result;
}

/** The fixed filter of the menu and the row limits of the group, both at once. */
export function inScope(record: DataRecord, menu: Menu, access: ModelAccess): boolean {
  const matches = (name: string, values: Value[]) => values.includes(record[name] ?? null);
  return (
    Object.entries(menu.filter ?? {}).every(([name, value]) => matches(name, [value])) &&
    Object.entries(access.rows ?? {}).every(([name, values]) => matches(name, values))
  );
}
