import type { Metadata } from "next";
import { RecordPage } from "@/components/content/record-page";
import { NoAccess } from "@/components/ui/states";
import { openRecord } from "@/services/content";
import { getViewer } from "@/services/viewer";

export const metadata: Metadata = { title: "مشاهده و ویرایش" };

export default async function Page({ params }: { params: Promise<{ menuId: string; recordId: string }> }) {
  const { menuId, recordId } = await params;
  const view = openRecord(await getViewer(), menuId, recordId);
  return view ? <RecordPage view={view} /> : <NoAccess />;
}
