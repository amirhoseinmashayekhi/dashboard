import assert from "node:assert/strict";
import { test } from "node:test";
import { extractStructure, type Field, type Structure } from "../openapi/extract.ts";
import { indexMetadata, type Metadata } from "../openapi/metadata.ts";
import { validateDocument } from "../openapi/validate.ts";
import { sampleMetadata, sampleText, sampleWith } from "./helpers.ts";

function extract(text: string, metadata: Metadata = {}): Structure {
  const result = validateDocument(Buffer.from(text));
  assert.ok(result.ok);
  return extractStructure(result.document, indexMetadata(metadata).index);
}

function field(structure: Structure, collection: string, key: string): Field {
  const found = structure.models.find((model) => model.collection === collection)?.fields.find((f) => f.key === key);
  assert.ok(found);
  return found;
}

test("reads models, actions and fields without metadata", () => {
  const structure = extract(sampleText);
  assert.deepEqual(structure.models.map((model) => model.collection), ["articles", "authors", "directus_files"]);
  assert.deepEqual(structure.metadata, { collections: false, fields: false, relations: false });

  const articles = structure.models[0]!;
  assert.equal(articles.tag, "ItemsArticles");
  assert.equal(articles.singleton, false);
  assert.deepEqual(articles.actions, ["create", "read", "update", "delete"]);
  assert.deepEqual(articles.fields.filter((f) => f.required).map((f) => f.key), ["id", "title"]);

  const types = Object.fromEntries(articles.fields.map((f) => [f.key, f.type]));
  assert.equal(types.view_count, "bigInteger");
  assert.equal(types.publish_date, "date");
  assert.equal(types.created_on, "timestamp");
  assert.equal(types.keywords, "csv");
  assert.equal(field(structure, "articles", "featured").nullable, true);
  assert.ok(structure.operations.some((o) => o.method === "patch" && o.path === "/items/articles/{id}"));
});

test("marks unclear types and relations instead of guessing", () => {
  const structure = extract(sampleText);
  const body = field(structure, "articles", "body");
  assert.equal(body.type, null);
  assert.deepEqual(body.possibleTypes, ["string", "text", "hash", "alias"]);
  assert.deepEqual(body.review, ["type_unclear"]);

  const author = field(structure, "articles", "author");
  assert.deepEqual(author.relation, { kind: "m2o", collections: ["authors"] });
  assert.deepEqual(author.review, ["relation_unconfirmed"]);
  assert.deepEqual(field(structure, "articles", "cover").relation, { kind: "file", collections: ["directus_files"] });
  assert.deepEqual(field(structure, "authors", "articles").relation, { kind: "o2m", collections: ["articles"] });
  // A UUID alone says nothing about a relation.
  assert.equal(field(structure, "articles", "id").relation, null);
});

test("metadata settles types and relations", () => {
  const structure = extract(sampleText, sampleMetadata());
  assert.deepEqual(structure.metadata, { collections: true, fields: true, relations: true });
  const body = field(structure, "articles", "body");
  assert.equal(body.type, "text");
  assert.deepEqual(body.review, []);
  assert.deepEqual(field(structure, "articles", "author").review, []);
  assert.deepEqual(field(structure, "authors", "articles").relation, { kind: "o2m", collections: ["articles"] });
  assert.equal(field(structure, "articles", "id").primaryKey, true);
});

test("metadata tells M2M and M2A apart from O2M", () => {
  const relations = [
    { collection: "links", field: "author_id", related_collection: "authors", meta: { one_field: "articles", junction_field: "target" } },
    { collection: "links", field: "target", related_collection: "articles", meta: {} },
  ];
  assert.deepEqual(field(extract(sampleText, { relations }), "authors", "articles").relation, {
    kind: "m2m",
    collections: ["articles"],
  });
  const any = [relations[0], { ...relations[1], related_collection: null, meta: { one_allowed_collections: ["articles", "pages"] } }];
  assert.deepEqual(field(extract(sampleText, { relations: any }), "authors", "articles").relation, {
    kind: "m2a",
    collections: ["articles", "pages"],
  });
});

test("unusable metadata is reported and the rest is still used", () => {
  const { index, warnings } = indexMetadata({ ...sampleMetadata(), relations: "no access" });
  assert.deepEqual(warnings.map((warning) => [warning.code, warning.path]), [["metadata_ignored", "/relations"]]);
  assert.equal(index.relations.length, 0);
  assert.ok(index.fields.size > 0);
});

test("finds a model that only a tag and paths mention", () => {
  const structure = extract(
    sampleWith((d) => {
      d.tags.push({ name: "ItemsPages", "x-collection": "pages" });
      d.paths["/items/pages"] = { get: { tags: ["ItemsPages"], responses: {} } };
      d.paths["/items/notes"] = { get: { responses: {} } };
    }),
  );
  const pages = structure.models.find((model) => model.collection === "pages");
  assert.deepEqual([pages?.tag, pages?.actions, pages?.review], ["ItemsPages", ["read"], ["schema_missing"]]);
  assert.ok(structure.models.some((model) => model.collection === "notes"));
});

test("recognizes a singleton", () => {
  const structure = extract(
    sampleWith((d) => {
      d.paths["/items/authors"].get.responses["200"].content["application/json"].schema.properties.data = {
        $ref: "#/components/schemas/ItemsAuthors",
      };
    }),
  );
  assert.equal(structure.models.find((model) => model.collection === "authors")?.singleton, true);
});
