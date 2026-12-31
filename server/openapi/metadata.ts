import type { Relation } from "./extract.ts";
import { hasUnstorableText, isObject, own, ownArray, ownString } from "./json.ts";
import type { Issue } from "./validate.ts";

/** Parsed answers of /collections, /fields and /relations. Each one is optional. */
export interface Metadata {
  collections?: unknown;
  fields?: unknown;
  relations?: unknown;
}

interface FieldMeta {
  type: string | null;
  interface: string | null;
  note: string | null;
  required: boolean;
  primaryKey: boolean | null;
}

interface RelationRow {
  collection: string;
  field: string;
  related: string | null;
  allowed: string[];
  oneField: string | null;
  junctionField: string | null;
}

export interface MetadataIndex {
  collections: Map<string, { note: string | null; singleton: boolean | null }>;
  fields: Map<string, Map<string, FieldMeta>>;
  relations: RelationRow[];
  relationOf(collection: string, field: string): Relation | null;
}

/** Unusable metadata becomes a warning. It never stops the import of the document itself. */
export function indexMetadata(metadata: Metadata): { index: MetadataIndex; warnings: Issue[] } {
  const warnings: Issue[] = [];
  const rows = (name: keyof Metadata): unknown[] => {
    const value = metadata[name];
    if (value === undefined) return [];
    const list = isObject(value) ? own(value, "data") : value;
    if (Array.isArray(list) && list.every(isObject)) return list;
    warnings.push({ code: "metadata_ignored", path: `/${name}`, message: `The ${name} metadata is not a list of objects.` });
    return [];
  };

  const collections: MetadataIndex["collections"] = new Map();
  for (const row of rows("collections")) {
    const collection = text(row, "collection");
    if (collection === null) continue;
    const singleton = own(own(row, "meta"), "singleton");
    collections.set(collection, {
      note: text(own(row, "meta"), "note"),
      singleton: typeof singleton === "boolean" ? singleton : null,
    });
  }

  const fields: MetadataIndex["fields"] = new Map();
  for (const row of rows("fields")) {
    const collection = text(row, "collection");
    const field = text(row, "field");
    if (collection === null || field === null) continue;
    const meta = own(row, "meta");
    const primaryKey = own(own(row, "schema"), "is_primary_key");
    if (!fields.has(collection)) fields.set(collection, new Map());
    fields.get(collection)!.set(field, {
      type: text(row, "type"),
      interface: text(meta, "interface"),
      note: text(meta, "note"),
      required: own(meta, "required") === true,
      primaryKey: typeof primaryKey === "boolean" ? primaryKey : null,
    });
  }

  const relations: RelationRow[] = [];
  for (const row of rows("relations")) {
    const collection = text(row, "collection");
    const field = text(row, "field");
    if (collection === null || field === null) continue;
    const meta = own(row, "meta");
    relations.push({
      collection,
      field,
      related: text(row, "related_collection"),
      allowed: ownArray(meta, "one_allowed_collections").filter(
        (name): name is string => typeof name === "string" && !hasUnstorableText(name),
      ),
      oneField: text(meta, "one_field"),
      junctionField: text(meta, "junction_field"),
    });
  }

  return {
    index: { collections, fields, relations, relationOf: (collection, field) => findRelation(relations, collection, field) },
    warnings,
  };
}

function text(value: unknown, key: string): string | null {
  const found = ownString(value, key);
  return found === null || hasUnstorableText(found) ? null : found;
}

function findRelation(relations: RelationRow[], collection: string, field: string): Relation | null {
  const direct = relations.find((row) => row.collection === collection && row.field === field);
  if (direct) {
    if (direct.related === null) return { kind: "m2a", collections: direct.allowed };
    return { kind: direct.related === "directus_files" ? "file" : "m2o", collections: [direct.related] };
  }
  const reverse = relations.find((row) => row.related === collection && row.oneField === field);
  if (!reverse) return null;
  if (reverse.junctionField === null) return { kind: "o2m", collections: [reverse.collection] };

  const far = relations.find((row) => row.collection === reverse.collection && row.field === reverse.junctionField);
  if (!far) return { kind: "unknown", collections: [reverse.collection] };
  return far.related === null
    ? { kind: "m2a", collections: far.allowed }
    : { kind: "m2m", collections: [far.related] };
}
