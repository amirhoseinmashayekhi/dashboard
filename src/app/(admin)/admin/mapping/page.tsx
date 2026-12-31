import type { Metadata } from "next";
import { MappingEditor } from "@/components/mapping/mapping-editor";
import { NoAccess } from "@/components/ui/states";
import { getConfig } from "@/services/source";
import { getViewer } from "@/services/viewer";

export const metadata: Metadata = { title: "نگاشت کامپوننت" };

export default async function Page() {
  if (!(await getViewer()).admin) return <NoAccess />;
  const { models, mapping } = getConfig();
  return <MappingEditor models={models.map(({ key, title, fields }) => ({ key, title, fields }))} published={mapping} />;
}
