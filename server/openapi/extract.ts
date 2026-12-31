import { isObject, own, ownArray, ownObject, ownString, type JsonObject } from "./json.ts";
import type { MetadataIndex } from "./metadata.ts";

export type Action = "create" | "read" | "update" | "delete";
export type RelationKind = "m2o" | "o2m" | "m2m" | "m2a" | "file" | "unknown";

export interface Relation {
  kind: RelationKind;
  collections: string[];
}

export interface Field {
  key: string;
  /** Directus type name, or null when the document alone does not settle it. */
  type: string | null;
  /** The types that fit when type is null. */
  possibleTypes: string[];
  nullable: boolean | null;
  required: boolean;
  description: string | null;
  primaryKey: boolean | null;
  interface: string | null;
  relation: Relation | null;
  /** Reasons an administrator should look at this field. */
  review: string[];
}

export interface Model {
  collection: string;
  system: boolean;
  tag: string | null;
  description: string | null;
  singleton: boolean | null;
  actions: Action[];
  fields: Field[];
  review: string[];
}

export interface Operation {
  method: string;
  path: string;
  operationId: string | null;
  tags: string[];
}

export interface Structure {
  models: Model[];
  operations: Operation[];
  /** Which optional Directus metadata was used. */
  metadata: { collections: boolean; fields: boolean; relations: boolean };
}

const ACTIONS: Record<string, Action> = { post: "create", get: "read", patch: "update", delete: "delete" };
const METHODS = new Set([...Object.keys(ACTIONS), "put", "search", "head", "options", "trace"]);

/** Reads models, fields and operations from a document that passed validateDocument. */
export function extractStructure(document: JsonObject, metadata: MetadataIndex): Structure {
  const schemas = ownObject(ownObject(document, "components"), "schemas");
  const paths = ownObject(document, "paths");
  const tags = ownArray(document, "tags");

  const schemaOf = new Map<string, JsonObject>();
  for (const schema of Object.values(schemas)) {
    const collection = ownString(schema, "x-collection");
    if (collection !== null) schemaOf.set(collection, schema as JsonObject);
  }
  const tagOf = new Map<string, unknown>();
  for (const tag of tags) {
    const collection = ownString(tag, "x-collection");
    if (collection !== null && !tagOf.has(collection)) tagOf.set(collection, tag);
  }
  const itemPaths = Object.keys(paths).flatMap((path) => path.match(/^\/items\/([^/{}]+)$/)?.[1] ?? []);

  const collections = [...new Set([...schemaOf.keys(), ...tagOf.keys(), ...itemPaths])];
  const models = collections.map((collection): Model => {
    const tag = tagOf.get(collection);
    const schema = schemaOf.get(collection);
    const system = collection.startsWith("directus_");
    const tagName = ownString(tag, "name");
    const fields = schema === undefined ? [] : extractFields(collection, schema, schemas, metadata);
    return {
      collection,
      system,
      tag: tagName,
      description: metadata.collections.get(collection)?.note ?? ownString(tag, "description"),
      singleton: metadata.collections.get(collection)?.singleton ?? singletonFromPaths(paths, collection),
      actions: actionsOf(paths, collection, tagName, system),
      fields,
      review: schema === undefined ? ["schema_missing"] : [],
    };
  });
  models.sort((a, b) => compare(a.collection, b.collection));

  const operations = Object.entries(paths).flatMap(([path, item]) =>
    Object.entries(item as JsonObject)
      .filter(([method]) => METHODS.has(method))
      .map(([method, operation]) => ({
        method,
        path,
        operationId: ownString(operation, "operationId"),
        tags: tagsOf(operation),
      })),
  );

  return {
    models,
    operations,
    metadata: {
      collections: metadata.collections.size > 0,
      fields: metadata.fields.size > 0,
      relations: metadata.relations.length > 0,
    },
  };
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function tagsOf(operation: unknown): string[] {
  return ownArray(operation, "tags").filter((tag): tag is string => typeof tag === "string");
}

function actionsOf(paths: JsonObject, collection: string, tag: string | null, system: boolean): Action[] {
  const found = new Set<Action>();
  for (const [path, item] of Object.entries(paths)) {
    const belongs = system
      ? (operation: unknown) => tag !== null && tagsOf(operation).includes(tag)
      : () => path === `/items/${collection}` || path === `/items/${collection}/{id}`;
    for (const [method, action] of Object.entries(ACTIONS)) {
      const operation = own(item, method);
      if (operation !== undefined && belongs(operation)) found.add(action);
    }
  }
  return Object.values(ACTIONS).filter((action) => found.has(action));
}

/** Directus describes the answer of a singleton as one item and any other answer as a list. */
function singletonFromPaths(paths: JsonObject, collection: string): boolean | null {
  const get = own(own(paths, `/items/${collection}`), "get");
  const content = own(own(own(get, "responses"), "200"), "content");
  const schema = own(own(content, "application/json"), "schema");
  const data = own(own(schema, "properties"), "data");
  if (ownString(data, "type") === "array") return false;
  return ownString(data, "$ref") !== null ? true : null;
}

function extractFields(
  collection: string,
  schema: JsonObject,
  schemas: JsonObject,
  metadata: MetadataIndex,
): Field[] {
  const required = new Set(ownArray(schema, "required"));
  return Object.entries(ownObject(schema, "properties")).map(([key, property]): Field => {
    const described = describeProperty(property, schemas);
    const meta = metadata.fields.get(collection)?.get(key);
    const relation = metadata.relationOf(collection, key) ?? described.relation;
    const review: string[] = [];

    const type = meta?.type ?? described.type;
    if (type === null) review.push("type_unclear");
    if (relation !== null && metadata.relationOf(collection, key) === null) review.push("relation_unconfirmed");

    const nullable = own(property, "nullable");
    return {
      key,
      type,
      possibleTypes: type === null ? described.possibleTypes : [],
      nullable: typeof nullable === "boolean" ? nullable : null,
      required: required.has(key) || meta?.required === true,
      description: meta?.note ?? ownString(property, "description"),
      primaryKey: meta?.primaryKey ?? null,
      interface: meta?.interface ?? null,
      relation,
      review,
    };
  });
}

interface Described {
  type: string | null;
  possibleTypes: string[];
  relation: Relation | null;
}

const known = (type: string): Described => ({ type, possibleTypes: [], relation: null });
const unclear = (...possibleTypes: string[]): Described => ({ type: null, possibleTypes, relation: null });

/**
 * Turns the type information of OASSpecsService.generateField in Directus 11.17.4 back into Directus types.
 * Several Directus types share one description there. Those stay unclear instead of being guessed.
 */
function describeProperty(property: unknown, schemas: JsonObject): Described {
  const oneOf = ownArray(property, "oneOf");
  const type = ownString(property, "type");

  if (type === "array") {
    const items = own(property, "items");
    const related = relatedCollections(ownArray(items, "oneOf"), schemas);
    if (related.length > 0) {
      // Directus also describes the junction of an M2M field this way, and M2A fields look alike.
      return { ...known("alias"), relation: { kind: related.length === 1 ? "o2m" : "m2a", collections: related } };
    }
    return isObject(items) && ownString(items, "type") === "string" ? known("csv") : unclear("json", "csv");
  }

  if (oneOf.length > 0) {
    const related = relatedCollections(oneOf, schemas);
    const keyType = oneOf.map((option) => describeProperty(option, schemas)).find((option) => option.type !== null);
    if (related.length > 0) {
      const kind = related.length > 1 ? "unknown" : related[0] === "directus_files" ? "file" : "m2o";
      const base = keyType ?? unclear("string", "text");
      return { type: base.type, possibleTypes: base.possibleTypes, relation: { kind, collections: related } };
    }
    return unclear("unknown");
  }

  const format = ownString(property, "format");
  switch (type) {
    case "boolean":
      return known("boolean");
    case "integer":
      return known(format === "int64" ? "bigInteger" : "integer");
    case "number":
      return known(format === "float" ? "float" : "decimal");
    case "object":
      return unclear("geometry", "json");
    case "string":
      switch (format) {
        case "uuid":
        case "date":
        case "time":
        case "timestamp":
        case "binary":
          return known(format);
        case "date-time":
          return known("dateTime");
        default:
          return unclear("string", "text", "hash", "alias");
      }
    default:
      return unclear("json", "unknown");
  }
}

function relatedCollections(options: unknown[], schemas: JsonObject): string[] {
  const names = options.flatMap((option) => {
    const ref = ownString(option, "$ref");
    const name = ref?.startsWith("#/components/schemas/") ? ref.slice("#/components/schemas/".length) : null;
    return (name && ownString(own(schemas, name), "x-collection")) || [];
  });
  return [...new Set(names)];
}
