import "server-only";
import { GROUPS, MAPPING, MENUS, MODELS, SITE } from "@/sample/config";
import { sampleRecords } from "@/sample/records";
import type { DataRecord } from "@/lib/types";

/**
 * The only place that reads sample data. CORE-01 and AUTH-01 replace this file with the
 * published settings, the signed-in person and Directus.
 *
 * There is no login yet, so a production build refuses to serve anything unless someone
 * sets SAMPLE_DATA=1 on purpose.
 */
export function assertSampleMode() {
  if (process.env.NODE_ENV === "production" && process.env.SAMPLE_DATA !== "1") {
    throw new Error("No data source is configured. Set SAMPLE_DATA=1 to run with sample data.");
  }
}

export function getConfig() {
  assertSampleMode();
  return { site: SITE, models: MODELS, menus: MENUS, groups: GROUPS, mapping: MAPPING };
}

// Changes stay in memory until the server restarts. globalThis survives hot reload.
const store = globalThis as typeof globalThis & { __sampleRecords?: Record<string, DataRecord[]> };

export function getRecords(model: string): DataRecord[] {
  assertSampleMode();
  store.__sampleRecords ??= sampleRecords();
  return (store.__sampleRecords[model] ??= []);
}
