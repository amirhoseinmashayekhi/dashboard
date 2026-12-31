"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { FormValues } from "@/lib/validation";
import { deleteContent, saveContent, type SaveResult } from "@/services/content";
import { getConfig } from "@/services/source";
import { getViewer, VIEWER_COOKIE } from "@/services/viewer";

export async function saveRecord(menuId: string, recordId: string | null, values: FormValues): Promise<SaveResult> {
  return saveContent(await getViewer(), menuId, recordId, values);
}

export async function deleteRecord(menuId: string, recordId: string): Promise<SaveResult> {
  return deleteContent(await getViewer(), menuId, recordId);
}

export async function switchSampleGroup(form: FormData) {
  const group = getConfig().groups.find((g) => g.id === form.get("group"));
  if (group) (await cookies()).set(VIEWER_COOKIE, group.id, { httpOnly: true, sameSite: "lax", path: "/" });
  redirect("/");
}
