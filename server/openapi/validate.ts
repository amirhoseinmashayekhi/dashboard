import { hasUnstorableText, isObject, own, ownObject, pointer, resolveRef, toStorableText, type JsonObject } from "./json.ts";

export interface Issue {
  /** Stable key. The interface translates it, the message is for developers. */
  code: string;
  /** JSON pointer to the place in the document. */
  path: string;
  message: string;
}

export type Validation = { ok: true; document: JsonObject } | { ok: false; errors: Issue[] };

const MAX_DEPTH = 100;
const MAX_ERRORS = 50;
const HTTP_METHODS = new Set(["get", "put", "post", "delete", "options", "head", "patch", "trace", "search"]);

/**
 * Checks that the bytes are a Directus OpenAPI description the dashboard can work with.
 * Nothing in the document is executed, and no address in it is ever requested.
 */
export function validateDocument(raw: Uint8Array): Validation {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(raw);
  } catch {
    return failure("not_utf8", "The file is not UTF-8 text.");
  }

  let document: unknown;
  try {
    document = JSON.parse(text);
  } catch (error) {
    return failure("not_json", `The file is not valid JSON: ${(error as Error).message}`);
  }
  if (!isObject(document)) return failure("not_an_object", "The file must contain one JSON object.");

  const errors: Issue[] = [];
  const add = (code: string, path: string, message: string) => {
    if (errors.length < MAX_ERRORS) errors.push({ code, path: toStorableText(path), message: toStorableText(message) });
  };

  walk(document, add);
  // The checks below assume a document of reasonable depth with safe text.
  if (errors.length > 0) return { ok: false, errors };

  const version = own(document, "openapi");
  if (typeof version !== "string" || !/^3\.0\.\d+$/.test(version)) {
    add("unsupported_openapi", "/openapi", "Expected OpenAPI 3.0.x, which Directus 11.17.4 generates.");
  }
  if (!isObject(own(document, "info"))) add("missing_info", "/info", "The info object is missing.");
  checkTags(document, add);
  checkPaths(document, add);
  checkSchemas(document, add);

  return errors.length > 0 ? { ok: false, errors } : { ok: true, document };
}

type Add = (code: string, path: string, message: string) => void;

function failure(code: string, message: string): Validation {
  return { ok: false, errors: [{ code, path: "", message: toStorableText(message) }] };
}

/** Visits every value without recursion, so that deep nesting cannot exhaust the stack. */
function walk(document: JsonObject, add: Add): void {
  const stack: { value: unknown; path: string; depth: number }[] = [{ value: document, path: "", depth: 0 }];
  while (stack.length > 0) {
    const { value, path, depth } = stack.pop()!;
    if (typeof value === "string" && hasUnstorableText(value)) {
      add("unsupported_text", path, "The text contains a null character or a broken Unicode character.");
    }
    if (typeof value !== "object" || value === null) continue;
    if (depth >= MAX_DEPTH) {
      add("too_deep", path, `The document is nested deeper than ${MAX_DEPTH} levels.`);
      return;
    }
    const ref = own(value, "$ref");
    if (typeof ref === "string") {
      if (!ref.startsWith("#/")) {
        add("external_reference", path, "References to other files or addresses are not allowed.");
      } else if (resolveRef(document, ref) === undefined) {
        add("broken_reference", path, `The reference ${ref} points to nothing.`);
      }
    }
    for (const [key, child] of Object.entries(value)) {
      if (hasUnstorableText(key)) {
        add("unsupported_text", path, "A key contains a null character or a broken Unicode character.");
      }
      stack.push({ value: child, path: path + pointer(key), depth: depth + 1 });
    }
  }
}

function checkTags(document: JsonObject, add: Add): void {
  const tags = own(document, "tags");
  if (tags === undefined) return;
  if (!Array.isArray(tags)) return add("invalid_tags", "/tags", "tags must be a list.");
  tags.forEach((tag, index) => {
    if (typeof own(tag, "name") !== "string") {
      add("invalid_tag", pointer("tags", index), "Each tag needs a name.");
    }
    checkCollectionKey(tag, pointer("tags", index), add);
  });
}

function checkPaths(document: JsonObject, add: Add): void {
  const paths = own(document, "paths");
  if (!isObject(paths) || Object.keys(paths).length === 0) {
    return add("missing_paths", "/paths", "The document describes no paths.");
  }
  for (const [path, item] of Object.entries(paths)) {
    if (!path.startsWith("/")) add("invalid_path", pointer("paths", path), "A path must start with a slash.");
    if (!isObject(item)) {
      add("invalid_path", pointer("paths", path), "A path must be an object.");
      continue;
    }
    for (const [method, operation] of Object.entries(item)) {
      if (!HTTP_METHODS.has(method)) continue;
      if (!isObject(operation) || !isObject(own(operation, "responses"))) {
        add("invalid_operation", pointer("paths", path, method), "An operation needs a responses object.");
      }
    }
  }
}

function checkSchemas(document: JsonObject, add: Add): void {
  const schemas = own(own(document, "components"), "schemas");
  if (!isObject(schemas)) return add("missing_schemas", "/components/schemas", "The document describes no schemas.");

  const owners = new Map<string, string>();
  let userModels = 0;
  for (const [name, schema] of Object.entries(schemas)) {
    const path = pointer("components", "schemas", name);
    if (!isObject(schema)) {
      add("invalid_schema", path, "A schema must be an object.");
      continue;
    }
    checkCollectionKey(schema, path, add);
    const collection = own(schema, "x-collection");
    if (typeof collection !== "string") continue;

    const other = owners.get(collection);
    if (other !== undefined) add("duplicate_model", path, `${other} already describes the model ${collection}.`);
    owners.set(collection, name);
    if (!collection.startsWith("directus_")) userModels += 1;

    const properties = own(schema, "properties");
    if (!isObject(properties)) {
      add("invalid_model", path, "A model needs a properties object.");
      continue;
    }
    for (const [field, property] of Object.entries(properties)) {
      if (!isObject(property)) add("invalid_field", path + pointer("properties", field), "A field must be an object.");
    }
    const required = own(schema, "required");
    if (required === undefined) continue;
    if (!Array.isArray(required) || required.some((field) => typeof field !== "string")) {
      add("invalid_required", `${path}/required`, "required must be a list of field names.");
      continue;
    }
    for (const field of required as string[]) {
      if (!Object.hasOwn(ownObject(schema, "properties"), field)) {
        add("unknown_required_field", `${path}/required`, `The required field ${field} is not described.`);
      }
    }
  }
  if (userModels === 0) {
    add("no_models", "/components/schemas", "The document describes no content model, only Directus system parts.");
  }
}

function checkCollectionKey(value: unknown, path: string, add: Add): void {
  const collection = own(value, "x-collection");
  if (collection !== undefined && (typeof collection !== "string" || collection === "")) {
    add("invalid_collection_key", path, "x-collection must be the name of a model.");
  }
}
