import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import pg from "pg";
import { migrate } from "./db/migrate.ts";
import type { Metadata } from "./openapi/metadata.ts";
import { activateVersion, importVersion, listVersions } from "./openapi/versions.ts";

const USAGE = `Usage (DATABASE_URL must point to the dashboard's own PostgreSQL database):
  node cli.ts migrate
  node cli.ts import <file> --actor <name> [--note <text>] [--collections <file>] [--fields <file>] [--relations <file>]
  node cli.ts activate <version> --expected <version|none> --actor <name>
  node cli.ts list`;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    actor: { type: "string" },
    note: { type: "string" },
    expected: { type: "string" },
    collections: { type: "string" },
    fields: { type: "string" },
    relations: { type: "string" },
  },
});
const [command, target] = positionals;

function need(value: string | undefined): string {
  if (value === undefined) throw new Error(USAGE);
  return value;
}

function versionNumber(value: string): number {
  if (!/^[1-9]\d{0,8}$/.test(value)) throw new Error(USAGE);
  return Number(value);
}

async function run(pool: pg.Pool): Promise<void> {
  switch (command) {
    case "migrate": {
      const applied = await migrate(pool);
      console.log(applied.length > 0 ? `Applied ${applied.join(", ")}` : "Nothing to apply");
      return;
    }
    case "import": {
      const metadata: Metadata = {};
      for (const name of ["collections", "fields", "relations"] as const) {
        const file = values[name];
        if (file !== undefined) metadata[name] = JSON.parse(await readFile(file, "utf8"));
      }
      const { version, sameContentAs } = await importVersion(pool, {
        document: await readFile(need(target)),
        source: "upload",
        actor: need(values.actor),
        note: values.note,
        metadata,
      });
      console.log(`Version ${version.versionNumber} is ${version.status}`);
      if (sameContentAs !== null) console.log(`Same content as version ${sameContentAs}`);
      for (const issue of [...version.report.errors, ...version.report.warnings]) {
        console.log(`  ${issue.code} ${issue.path} ${issue.message}`);
      }
      if (version.status === "invalid") process.exitCode = 1;
      return;
    }
    case "activate": {
      const expected = need(values.expected);
      await activateVersion(pool, {
        versionNumber: versionNumber(need(target)),
        expectedActive: expected === "none" ? null : versionNumber(expected),
        actor: need(values.actor),
      });
      console.log(`Version ${target} is active`);
      return;
    }
    case "list":
      for (const version of await listVersions(pool)) {
        console.log(
          [
            version.active ? "*" : " ",
            version.versionNumber,
            version.status,
            version.createdAt.toISOString(),
            version.createdBy,
            version.note,
          ].join("\t"),
        );
      }
      return;
    default:
      throw new Error(USAGE);
  }
}

try {
  const pool = new pg.Pool({ connectionString: need(process.env.DATABASE_URL) });
  try {
    await run(pool);
  } finally {
    await pool.end();
  }
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
