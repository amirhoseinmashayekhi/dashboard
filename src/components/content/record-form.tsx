"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { saveRecord } from "@/app/actions";
import { toPersianDigits } from "@/lib/digits";
import { schemaFor, toFormValue, type FormValues } from "@/lib/validation";
import type { RecordView } from "@/services/content";
import { FieldInput } from "../fields/field-input";
import { FieldValue } from "../fields/field-value";
import { Button, ButtonLink } from "../ui/button";
import { Notice } from "../ui/message";

export function RecordForm({ view }: { view: RecordView }) {
  const router = useRouter();
  const [failure, setFailure] = useState<string | null>(null);
  const back = `/content/${view.menuId}`;
  const byName = useMemo(() => new Map(view.fields.map((f) => [f.name, f])), [view.fields]);
  const names = useMemo(() => view.sections.flatMap((s) => s.fields.map((f) => f.name)), [view.sections]);
  const defaultValues = useMemo<FormValues>(
    () => Object.fromEntries(names.map((name) => {
      const field = byName.get(name)!;
      const start = view.record[name] ?? (field.type === "csv" ? [] : field.type === "boolean" && !field.nullable ? false : null);
      return [name, toFormValue(start)];
    })),
    [names, byName, view.record],
  );
  const { control, handleSubmit, reset, setError, formState } = useForm<FormValues>({
    defaultValues,
    // Errors move focus in the order of the fields on the page.
    resolver: zodResolver(schemaFor(names.map((n) => byName.get(n)!))),
  });

  const onSubmit = async (values: FormValues) => {
    setFailure(null);
    let result: Awaited<ReturnType<typeof saveRecord>>;
    try {
      result = await saveRecord(view.menuId, view.mode === "create" ? null : view.record.id, values);
    } catch {
      setFailure("ذخیره انجام نشد. نوشته‌های شما در فرم مانده است. دوباره تلاش کنید.");
      return;
    }
    if (result.ok) {
      router.push(`${back}?saved=1`);
      return;
    }
    setFailure(result.message);
    const wrong = names.filter((n) => result.errors?.[n]);
    wrong.forEach((name, i) => setError(name, { type: "server", message: result.errors![name] }, { shouldFocus: i === 0 }));
  };

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
      {failure && <Notice tone="danger">{failure}</Notice>}
      {view.sections.map((section) => (
        <section key={section.title} className="card p-4 md:p-6">
          <h2 className="mb-4 text-base font-semibold">{section.title}</h2>
          <div className="grid gap-x-5 gap-y-4 md:grid-cols-2">
            {section.fields.map(({ name, width }) => {
              const field = byName.get(name)!;
              return (
                <Controller key={name} name={name} control={control}
                  render={({ field: { ref, value, onChange, onBlur }, fieldState: { error } }) => {
                    const id = `field-${name}`;
                    const text = typeof value === "string" ? value : "";
                    const grouped = field.component === "form.radio" || field.component === "form.boolean-choice";
                    const label = <>{field.title}{field.required && <span className="text-danger" aria-hidden> *</span>}</>;
                    return (
                      <div className={`min-w-0 ${width === "full" ? "md:col-span-2" : ""}`}>
                        {grouped ? <span id={`${id}-label`} className="mb-1 block font-medium">{label}</span> : <label htmlFor={id} className="mb-1 block font-medium">{label}</label>}
                        <FieldInput field={field} value={value ?? null} onChange={onChange} onBlur={onBlur} inputRef={ref} id={id}
                          aria-label={grouped ? field.title : undefined} aria-required={field.required || undefined} aria-invalid={!!error} aria-describedby={`${id}-help`} />
                        <div id={`${id}-help`} className="mt-1 flex justify-between gap-3 text-xs">
                          {error ? <p className="text-danger">{error.message}</p> : <p className="text-ink-muted">{field.help}</p>}
                          {field.maxLength && (
                            <p className="shrink-0 text-ink-muted">{toPersianDigits(text.length)} از {toPersianDigits(field.maxLength)}</p>
                          )}
                        </div>
                      </div>
                    );
                  }} />
              );
            })}
          </div>
        </section>
      ))}
      {view.info.length > 0 && <RecordInfo view={view} />}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" look="primary" disabled={formState.isSubmitting}>{formState.isSubmitting ? "در حال ذخیره" : "ذخیره"}</Button>
        <Button disabled={!formState.isDirty || formState.isSubmitting} onClick={() => { reset(); setFailure(null); }}>بازنشانی</Button>
        <ButtonLink look="quiet" href={back}>انصراف</ButtonLink>
      </div>
    </form>
  );
}

/** Fields that this person may read but not change. */
export function RecordInfo({ view, title = "اطلاعات فقط‌خواندنی" }: { view: RecordView; title?: string }) {
  return (
    <section className="card p-4 md:p-6">
      <h2 className="mb-4 text-base font-semibold">{title}</h2>
      <dl className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
        {view.info.map((f) => (
          <div key={f.name} className="min-w-0">
            <dt className="text-xs text-ink-muted">{f.title}</dt>
            <dd><FieldValue field={f} value={view.record[f.name]} /></dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
