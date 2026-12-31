"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "./button";
import { StateMessage } from "./message";

export function NoAccess() {
  return (
    <div className="card">
      <StateMessage kind="denied" title="دسترسی به این بخش ممکن نیست" action={<ButtonLink href="/">بازگشت به صفحه اول</ButtonLink>}>
        این صفحه وجود ندارد یا گروه شما اجازه دیدن آن را ندارد.
      </StateMessage>
    </div>
  );
}

export function LoadFailed({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="card">
      <StateMessage kind="error" title="این بخش بارگذاری نشد" action={<Button look="primary" onClick={retry}>تلاش دوباره</Button>}>
        اتصال را بررسی کنید و دوباره تلاش کنید.
      </StateMessage>
    </div>
  );
}

export function Loading() {
  return (
    <div role="status" className="flex animate-pulse flex-col gap-5">
      <span className="sr-only">در حال بارگذاری</span>
      <div className="h-8 w-48 rounded-control bg-line" />
      <div className="card h-96" />
    </div>
  );
}
