import "server-only";
import { cookies } from "next/headers";
import { getConfig } from "./source";
import type { Group } from "@/lib/types";

export const VIEWER_COOKIE = "sample_group";

/**
 * Temporary stand-in for the signed-in person, so the permission rules can be seen.
 * This is not a login. AUTH-01 replaces it.
 */
export async function getViewer(): Promise<Group> {
  // Reading the cookie first also makes every page render per request, never at build time.
  const chosen = (await cookies()).get(VIEWER_COOKIE)?.value;
  const { groups } = getConfig();
  return groups.find((g) => g.id === chosen) ?? groups[0];
}
