export type JsonObject = Record<string, unknown>;

export function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Own properties only, so a document key such as "constructor" never reaches Object.prototype. */
export function own(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null && Object.hasOwn(value, key)
    ? (value as JsonObject)[key]
    : undefined;
}

export function ownObject(value: unknown, key: string): JsonObject {
  const child = own(value, key);
  return isObject(child) ? child : {};
}

export function ownArray(value: unknown, key: string): unknown[] {
  const child = own(value, key);
  return Array.isArray(child) ? child : [];
}

export function ownString(value: unknown, key: string): string | null {
  const child = own(value, key);
  return typeof child === "string" ? child : null;
}

export function pointer(...parts: (string | number)[]): string {
  return parts.map((part) => `/${String(part).replaceAll("~", "~0").replaceAll("/", "~1")}`).join("");
}

/** Resolves a local reference such as #/components/schemas/ItemsArticles. */
export function resolveRef(document: JsonObject, ref: string): unknown {
  let current: unknown = document;
  for (const part of ref.slice(2).split("/")) {
    let key: string;
    try {
      key = decodeURIComponent(part).replaceAll("~1", "/").replaceAll("~0", "~");
    } catch {
      return undefined;
    }
    current = own(current, key);
  }
  return current;
}

/** PostgreSQL jsonb and text refuse these characters, although JSON allows them. */
export function hasUnstorableText(text: string): boolean {
  return text.includes("\0") || !text.isWellFormed();
}

export function toStorableText(text: string): string {
  return text.replaceAll("\0", "\uFFFD").toWellFormed();
}
