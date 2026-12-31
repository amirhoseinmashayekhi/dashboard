import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";
import { migrate } from "../db/migrate.ts";
import type { JsonObject } from "../openapi/json.ts";
import type { Metadata } from "../openapi/metadata.ts";

const fixture = (name: string) => readFileSync(join(import.meta.dirname, "fixtures", name), "utf8");

export const sampleText = fixture("openapi.json");
export const sampleMetadata = (): Metadata => JSON.parse(fixture("metadata.json"));

/** A copy of the sample, changed by edit, as file text. */
export function sampleWith(edit: (document: any) => void): string {
  const document = JSON.parse(sampleText) as JsonObject;
  edit(document);
  return JSON.stringify(document);
}

/** Creates an empty database next to the one in TEST_DATABASE_URL and removes it afterwards. */
export async function createTestDatabase(): Promise<{ pool: pg.Pool; drop: () => Promise<void> }> {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("Set TEST_DATABASE_URL to a PostgreSQL server where databases may be created.");
  const name = `dashboard_test_${randomBytes(6).toString("hex")}`;
  const admin = new pg.Client({ connectionString: url });
  await admin.connect();
  await admin.query(`CREATE DATABASE ${name}`);

  const target = new URL(url);
  target.pathname = `/${name}`;
  const pool = new pg.Pool({ connectionString: target.href });
  await migrate(pool);
  return {
    pool,
    drop: async () => {
      await pool.end();
      await admin.query(`DROP DATABASE ${name}`);
      await admin.end();
    },
  };
}
