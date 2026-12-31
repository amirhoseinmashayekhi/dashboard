import { ArrowRight } from "lucide-react";
import type { RecordView } from "@/services/content";
import { FieldValue } from "../fields/field-value";
import { ButtonLink } from "../ui/button";
import { PageHeader } from "../ui/page-header";
import { RecordForm, RecordInfo } from "./record-form";

export function RecordPage({ view }: { view: RecordView }) {
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title={view.title}
        description={view.mode === "edit" ? `ویرایش ${view.itemTitle}` : view.mode === "detail" ? `مشاهده ${view.itemTitle}` : undefined}
        actions={<ButtonLink look="quiet" href={`/content/${view.menuId}`}><ArrowRight size={18} aria-hidden />{view.menuTitle}</ButtonLink>} />
      {view.mode === "detail" ? (
        <div className="flex flex-col gap-5">
          {view.sections.map((section) => (
            <section key={section.title} className="card p-4 md:p-6">
              <h2 className="mb-4 text-base font-semibold">{section.title}</h2>
              <dl className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                {section.fields.map(({ name, width }) => {
                  const field = view.fields.find((f) => f.name === name)!;
                  return (
                    <div key={name} className={`min-w-0 ${width === "full" ? "sm:col-span-2" : ""}`}>
                      <dt className="text-xs text-ink-muted">{field.title}</dt>
                      <dd><FieldValue field={field} value={view.record[name]} /></dd>
                    </div>
                  );
                })}
              </dl>
            </section>
          ))}
          {view.info.length > 0 && <RecordInfo view={view} title="اطلاعات دیگر" />}
        </div>
      ) : <RecordForm view={view} />}
    </div>
  );
}
