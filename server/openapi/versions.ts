import { createHash } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import { withTransaction } from "../db/transaction.ts";
import { extractStructure, type Structure } from "./extract.ts";
import { hasUnstorableText, isObject, type JsonObject } from "./json.ts";
import { indexMetadata, type Metadata } from "./metadata.ts";
import { validateDocument, type Issue } from "./validate.ts";

/*
 * Callers must check that the actor may manage API descriptions. This module only records who acted.
 */

export const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;

export type Source = "upload" | "paste" | "directus";

export interface Report {
  errors: Issue[];
  warnings: Issue[];
}

export interface VersionSummary {
  versionNumber: number;
  status: "valid" | "invalid";
  source: Source;
  note: string;
  createdBy: string;
  createdAt: Date;
  report: Report;
  active: boolean;
}

export interface Version extends VersionSummary {
  structure: Structure | null;
}

export interface Activation {
  versionNumber: number;
  previousVersionNumber: number | null;
  activatedBy: string;
  activatedAt: Date;
}

export type VersionErrorCode =
  | "document_too_large"
  | "invalid_input"
  | "version_not_found"
  | "version_invalid"
  | "active_version_changed";

export class VersionError extends Error {
  readonly code: VersionErrorCode;
  constructor(code: VersionErrorCode, message: string) {
    super(message);
    this.name = "VersionError";
    this.code = code;
  }
}

export interface ImportInput {
  /** The file exactly as received. */
  document: Uint8Array | string;
  source: Source;
  actor: string;
  note?: string;
  metadata?: Metadata;
}

export interface ImportResult {
  version: VersionSummary;
  /** The newest earlier valid version with the same content, if there is one. */
  sameContentAs: number | null;
}

/**
 * Validates a document and records it as a new version, broken or not.
 * It never changes which version is active. Only activateVersion does.
 */
export async function importVersion(pool: Pool, input: ImportInput): Promise<ImportResult> {
  const raw = typeof input.document === "string" ? Buffer.from(input.document, "utf8") : Buffer.from(input.document);
  if (raw.byteLength > MAX_DOCUMENT_BYTES) {
    throw new VersionError("document_too_large", `The file is larger than ${MAX_DOCUMENT_BYTES} bytes.`);
  }
  const actor = checkActor(input.actor);
  const note = input.note ?? "";
  if (hasUnstorableText(note)) throw new VersionError("invalid_input", "The note contains unsupported characters.");

  const validation = validateDocument(raw);
  let structure: Structure | null = null;
  let contentHash: string | null = null;
  const report: Report = { errors: [], warnings: [] };
  if (validation.ok) {
    const { index, warnings } = indexMetadata(input.metadata ?? {});
    structure = extractStructure(validation.document, index);
    contentHash = hashContent(validation.document);
    report.warnings = warnings;
  } else {
    report.errors = validation.errors;
  }

  return withTransaction(pool, async (client) => {
    await lock(client);
    const same = contentHash
      ? await client.query<{ version_number: number }>(
          "SELECT version_number FROM openapi_versions WHERE content_hash = $1 ORDER BY version_number DESC LIMIT 1",
          [contentHash],
        )
      : null;
    const { rows } = await client.query<SummaryRow>(
      `INSERT INTO openapi_versions
         (version_number, status, source, note, created_by, raw_document, content_hash, structure, report)
       SELECT coalesce(max(version_number), 0) + 1, $1, $2, $3, $4, $5, $6, $7, $8 FROM openapi_versions
       RETURNING version_number, status, source, note, created_by, created_at, report, false AS active`,
      [
        validation.ok ? "valid" : "invalid",
        input.source,
        note,
        actor,
        raw,
        contentHash,
        structure === null ? null : JSON.stringify(structure),
        JSON.stringify(report),
      ],
    );
    return { version: toSummary(rows[0]!), sameContentAs: same?.rows[0]?.version_number ?? null };
  });
}

/**
 * Makes a valid version the active one. Going back to an older version is the same call.
 * expectedActive is the active version the administrator saw. If it changed since, nothing happens.
 */
export async function activateVersion(
  pool: Pool,
  input: { versionNumber: number; expectedActive: number | null; actor: string },
): Promise<void> {
  const actor = checkActor(input.actor);
  await withTransaction(pool, async (client) => {
    await lock(client);
    const { rows } = await client.query<{ status: string }>(
      "SELECT status FROM openapi_versions WHERE version_number = $1",
      [input.versionNumber],
    );
    if (!rows[0]) throw new VersionError("version_not_found", `Version ${input.versionNumber} does not exist.`);
    if (rows[0].status !== "valid") {
      throw new VersionError("version_invalid", `Version ${input.versionNumber} did not pass validation.`);
    }
    const active = await activeNumber(client);
    if (active !== input.expectedActive) {
      throw new VersionError("active_version_changed", `The active version is now ${active ?? "none"}.`);
    }
    if (active === input.versionNumber) return;

    await client.query(
      `INSERT INTO openapi_active_version (version_number) VALUES ($1)
       ON CONFLICT (singleton) DO UPDATE SET version_number = excluded.version_number`,
      [input.versionNumber],
    );
    await client.query(
      "INSERT INTO openapi_activations (version_number, previous_version_number, activated_by) VALUES ($1, $2, $3)",
      [input.versionNumber, active, actor],
    );
  });
}

const SUMMARY = `v.version_number, v.status, v.source, v.note, v.created_by, v.created_at, v.report,
  a.version_number IS NOT NULL AS active`;
const FROM = "openapi_versions v LEFT JOIN openapi_active_version a ON a.version_number = v.version_number";

/** Newest first. Pass the last number of a page as before to get the next page. */
export async function listVersions(
  pool: Pool,
  { limit = 50, before = null }: { limit?: number; before?: number | null } = {},
): Promise<VersionSummary[]> {
  const { rows } = await pool.query<SummaryRow>(
    `SELECT ${SUMMARY} FROM ${FROM}
     WHERE $1::integer IS NULL OR v.version_number < $1
     ORDER BY v.version_number DESC LIMIT $2`,
    [before, limit],
  );
  return rows.map(toSummary);
}

export async function getVersion(pool: Pool, versionNumber: number): Promise<Version | null> {
  const { rows } = await pool.query<VersionRow>(
    `SELECT ${SUMMARY}, v.structure FROM ${FROM} WHERE v.version_number = $1`,
    [versionNumber],
  );
  return rows[0] ? { ...toSummary(rows[0]), structure: rows[0].structure } : null;
}

export async function getActiveVersion(pool: Pool): Promise<Version | null> {
  const { rows } = await pool.query<VersionRow>(
    `SELECT ${SUMMARY}, v.structure FROM ${FROM} WHERE a.version_number IS NOT NULL`,
  );
  return rows[0] ? { ...toSummary(rows[0]), structure: rows[0].structure } : null;
}

/** The original file, byte for byte. */
export async function getRawDocument(pool: Pool, versionNumber: number): Promise<Buffer | null> {
  const { rows } = await pool.query<{ raw_document: Buffer }>(
    "SELECT raw_document FROM openapi_versions WHERE version_number = $1",
    [versionNumber],
  );
  return rows[0]?.raw_document ?? null;
}

/** Newest first. */
export async function listActivations(pool: Pool, limit = 50): Promise<Activation[]> {
  const { rows } = await pool.query<{
    version_number: number;
    previous_version_number: number | null;
    activated_by: string;
    activated_at: Date;
  }>("SELECT * FROM openapi_activations ORDER BY id DESC LIMIT $1", [limit]);
  return rows.map((row) => ({
    versionNumber: row.version_number,
    previousVersionNumber: row.previous_version_number,
    activatedBy: row.activated_by,
    activatedAt: row.activated_at,
  }));
}

interface SummaryRow {
  version_number: number;
  status: "valid" | "invalid";
  source: Source;
  note: string;
  created_by: string;
  created_at: Date;
  report: Report;
  active: boolean;
}

interface VersionRow extends SummaryRow {
  structure: Structure | null;
}

function toSummary(row: SummaryRow): VersionSummary {
  return {
    versionNumber: row.version_number,
    status: row.status,
    source: row.source,
    note: row.note,
    createdBy: row.created_by,
    createdAt: row.created_at,
    report: row.report,
    active: row.active,
  };
}

function checkActor(actor: string): string {
  if (actor.trim() === "" || hasUnstorableText(actor)) throw new VersionError("invalid_input", "The actor is missing.");
  return actor;
}

/** Imports and activations run one at a time, which keeps version numbers without gaps. */
async function lock(client: PoolClient): Promise<void> {
  await client.query("SELECT pg_advisory_xact_lock(hashtext('dashboard-openapi-versions'))");
}

async function activeNumber(client: PoolClient): Promise<number | null> {
  const { rows } = await client.query<{ version_number: number }>("SELECT version_number FROM openapi_active_version");
  return rows[0]?.version_number ?? null;
}

/** Directus puts a new random value in info.version on every export, so it does not count as a change. */
function hashContent(document: JsonObject): string {
  const info = isObject(document.info) ? { ...document.info, version: undefined } : document.info;
  return createHash("sha256").update(JSON.stringify(sortKeys({ ...document, info }))).digest("hex");
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (!isObject(value)) return value;
  // Entries instead of an object, because assigning a key named __proto__ would lose it.
  return { object: Object.keys(value).sort().map((key) => [key, sortKeys(value[key])]) };
}
