import assert from "node:assert/strict";
import { test } from "node:test";
import { validateDocument } from "../openapi/validate.ts";
import { sampleText, sampleWith } from "./helpers.ts";

function codes(document: string | Uint8Array): string[] {
  const result = validateDocument(typeof document === "string" ? Buffer.from(document) : document);
  return result.ok ? [] : [...new Set(result.errors.map((error) => error.code))];
}

test("accepts the sample, also with a byte order mark", () => {
  assert.deepEqual(codes(sampleText), []);
  assert.deepEqual(codes(`\uFEFF${sampleText}`), []);
});

const broken: [name: string, document: string | Uint8Array, code: string][] = [
  ["an empty file", "", "not_json"],
  ["a file cut off in the middle", sampleText.slice(0, 5000), "not_json"],
  ["bytes that are not UTF-8", Uint8Array.of(0x7b, 0xff, 0x7d), "not_utf8"],
  ["a list", "[]", "not_an_object"],
  ["another OpenAPI version", sampleWith((d) => (d.openapi = "2.0")), "unsupported_openapi"],
  ["no info", sampleWith((d) => delete d.info), "missing_info"],
  ["no paths", sampleWith((d) => (d.paths = {})), "missing_paths"],
  ["an operation without responses", sampleWith((d) => delete d.paths["/items/articles"].get.responses), "invalid_operation"],
  ["no schemas", sampleWith((d) => { d.paths = { "/x": {} }; delete d.components; }), "missing_schemas"],
  ["a removed schema that others use", sampleWith((d) => delete d.components.schemas.ItemsAuthors), "broken_reference"],
  ["a reference to another address", sampleWith((d) => (d.components.schemas.ItemsArticles.properties.body = { $ref: "http://127.0.0.1/x" })), "external_reference"],
  ["a reference into the object prototype", sampleWith((d) => (d.components.schemas.ItemsArticles.properties.body = { $ref: "#/constructor/name" })), "broken_reference"],
  ["a model without fields", sampleWith((d) => delete d.components.schemas.ItemsArticles.properties), "invalid_model"],
  ["a field that is text", sampleWith((d) => (d.components.schemas.ItemsArticles.properties.body = "text")), "invalid_field"],
  ["a required list that is text", sampleWith((d) => (d.components.schemas.ItemsArticles.required = "title")), "invalid_required"],
  ["a required field that does not exist", sampleWith((d) => d.components.schemas.ItemsArticles.required.push("gone")), "unknown_required_field"],
  ["one model described twice", sampleWith((d) => (d.components.schemas.Copy = d.components.schemas.ItemsArticles)), "duplicate_model"],
  ["only Directus system parts", sampleWith((d) => { d.paths = { "/x": {} }; const { Files } = d.components.schemas; d.components.schemas = { Files }; }), "no_models"],
  ["a null character", sampleWith((d) => (d.info.title = "a\0b")), "unsupported_text"],
  ["half of a Unicode pair", sampleWith((d) => (d.info.title = "\ud800")), "unsupported_text"],
  ["extreme nesting", `{"a":${"[".repeat(50_000)}${"]".repeat(50_000)}}`, "too_deep"],
];

for (const [name, document, code] of broken) {
  test(`rejects ${name}`, () => assert.deepEqual(codes(document), [code]));
}
