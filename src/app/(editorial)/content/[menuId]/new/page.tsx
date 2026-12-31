import type { Metadata } from "next";
import { RecordPage } from "@/components/content/record-page";
import { NoAccess } from "@/components/ui/states";
import { openRecord } from "@/services/content";
import { getViewer } from "@/services/viewer";

export const metadata: Metadata = { title: "ثبت مورد تازه" };

export default async function Page({ params }: { params: Promise<{ menuId: string }> }) {
  const view = openRecord(await getViewer(), (await params).menuId, null);
  return view ? <RecordPage view={view} /> : <NoAccess />;
}
