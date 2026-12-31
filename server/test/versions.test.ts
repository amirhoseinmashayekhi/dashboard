import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import type { Pool } from "pg";
import { migrate } from "../db/migrate.ts";
import {
  activateVersion,
  getActiveVersion,
  getRawDocument,
  getVersion,
  importVersion,
  listActivations,
  listVersions,
  MAX_DOCUMENT_BYTES,
  VersionError,
  type ImportInput,
  type VersionErrorCode,
} from "../openapi/versions.ts";
import { createTestDatabase, sampleMetadata, sampleText, sampleWith } from "./helpers.ts";

let pool: Pool;
let drop: () => Promise<void>;
before(async () => ({ pool, drop } = await createTestDatabase()));
after(() => drop());
beforeEach(() => pool.query("TRUNCATE openapi_versions, openapi_active_version, openapi_activations"));

const load = (document: ImportInput["document"], extra: Partial<ImportInput> = {}) =>
  importVersion(pool, { document, source: "upload", actor: "admin-1", ...extra });
const activate = (versionNumber: number, expectedActive: number | null) =>
  activateVersion(pool, { versionNumber, expectedActive, actor: "admin-2" });
const refusedWith = (code: VersionErrorCode) => (error: unknown) => error instanceof VersionError && error.code === code;

test("a valid import is stored completely and waits for activation", async () => {
  const { version, sameContentAs } = await load(sampleText, { note: "اولین نسخه", source: "paste", metadata: sampleMetadata() });
  assert.equal(version.versionNumber, 1);
  assert.equal(version.status, "valid");
  assert.equal(version.active, false);
  assert.equal(sameContentAs, null);
  assert.equal(await getActiveVersion(pool), null);

  const stored = await getVersion(pool, 1);
  assert.ok(stored);
  assert.deepEqual([stored.createdBy, stored.note, stored.source], ["admin-1", "اولین نسخه", "paste"]);
  assert.ok(Math.abs(Date.now() - stored.createdAt.getTime()) < 60_000);
  assert.deepEqual(stored.structure?.models.map((model) => model.collection), ["articles", "authors", "directus_files"]);
  assert.equal((await getRawDocument(pool, 1))?.toString("utf8"), sampleText);

  await activate(1, null);
  assert.equal((await getActiveVersion(pool))?.versionNumber, 1);
});

test("a broken import is recorded and leaves the active version unchanged", async () => {
  await load(sampleText);
  await activate(1, null);
  const activeBefore = await getActiveVersion(pool);

  const files = [Buffer.from([0x7b, 0xff, 0x00]), sampleText.slice(0, 5000), sampleWith((d) => delete d.components.schemas.ItemsAuthors), "\0"];
  for (const [index, file] of files.entries()) {
    const { version } = await load(file);
    assert.equal(version.status, "invalid");
    assert.ok(version.report.errors.length > 0);
    assert.deepEqual(await getRawDocument(pool, version.versionNumber), Buffer.from(file as string));
    await assert.rejects(activate(index + 2, 1), refusedWith("version_invalid"));
  }
  assert.deepEqual(await getActiveVersion(pool), activeBefore);
  assert.equal((await listActivations(pool)).length, 1);
});

test("the database itself refuses an invalid active version", async () => {
  await load("broken");
  await assert.rejects(pool.query("INSERT INTO openapi_active_version (version_number) VALUES (1)"), /foreign key/);
  await assert.rejects(
    pool.query("INSERT INTO openapi_active_version (version_number, status) VALUES (1, 'invalid')"),
    /check constraint/,
  );
});

test("history lists every import and activation, and going back works", async () => {
  await load(sampleText, { note: "first" });
  await load("broken", { note: "second" });
  await load(sampleWith((d) => (d.components.schemas.ItemsArticles.properties.subtitle = { type: "string" })), { note: "third" });
  await activate(1, null);
  await activate(3, 1);
  await activate(1, 3);

  const versions = await listVersions(pool);
  assert.deepEqual(
    versions.map((v) => [v.versionNumber, v.status, v.note, v.active]),
    [[3, "valid", "third", false], [2, "invalid", "second", false], [1, "valid", "first", true]],
  );
  assert.deepEqual((await listVersions(pool, { limit: 1, before: 3 })).map((v) => v.versionNumber), [2]);
  assert.deepEqual(
    (await listActivations(pool)).map((a) => [a.versionNumber, a.previousVersionNumber, a.activatedBy]),
    [[1, 3, "admin-2"], [3, 1, "admin-2"], [1, null, "admin-2"]],
  );
});

test("history cannot be changed or deleted", async () => {
  await load(sampleText);
  await activate(1, null);
  await assert.rejects(pool.query("UPDATE openapi_versions SET note = 'x'"), /append-only/);
  await assert.rejects(pool.query("DELETE FROM openapi_versions"), /append-only/);
  await assert.rejects(pool.query("DELETE FROM openapi_activations"), /append-only/);
});

test("each explicit import is a version, and equal content is recognized", async () => {
  await load(sampleText);
  // Directus writes a new info.version on every export.
  const again = await load(sampleWith((d) => (d.info.version = "another random value")));
  assert.deepEqual([again.version.versionNumber, again.sameContentAs], [2, 1]);
  const changed = await load(sampleWith((d) => (d.info.title = "Changed")));
  assert.deepEqual([changed.version.versionNumber, changed.sameContentAs], [3, null]);
});

test("activation is refused when the version is missing or the active one changed", async () => {
  await load(sampleText);
  await load(sampleText);
  await assert.rejects(activate(9, null), refusedWith("version_not_found"));
  await activate(2, null);
  await assert.rejects(activate(1, null), refusedWith("active_version_changed"));
  assert.equal((await getActiveVersion(pool))?.versionNumber, 2);
  await activate(2, 2);
  assert.equal((await listActivations(pool)).length, 1);
});

test("simultaneous imports get different numbers, and one of two activations wins", async () => {
  const results = await Promise.all(Array.from({ length: 8 }, () => load(sampleText)));
  assert.deepEqual(results.map((r) => r.version.versionNumber).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8]);
  const outcomes = await Promise.allSettled([activate(1, null), activate(2, null)]);
  assert.deepEqual(outcomes.map((o) => o.status).sort(), ["fulfilled", "rejected"]);
});

test("oversized files and missing actors are refused before anything is stored", async () => {
  await assert.rejects(load(new Uint8Array(MAX_DOCUMENT_BYTES + 1)), refusedWith("document_too_large"));
  await assert.rejects(load(sampleText, { actor: " " }), refusedWith("invalid_input"));
  assert.deepEqual(await listVersions(pool), []);
});

test("migrations run once", async () => {
  assert.deepEqual(await migrate(pool), []);
});
