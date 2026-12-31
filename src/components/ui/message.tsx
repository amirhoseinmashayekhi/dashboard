import { CircleAlert, CircleCheck, Inbox, Lock } from "lucide-react";

const STATES = { empty: Inbox, denied: Lock, error: CircleAlert };

/** One look for "nothing here", "not allowed" and "something failed". */
export function StateMessage({ kind, title, children, action }: {
  kind: keyof typeof STATES; title: string; children?: React.ReactNode; action?: React.ReactNode;
}) {
  const Icon = STATES[kind];
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-14 text-center" role={kind === "error" ? "alert" : undefined}>
      <Icon size={32} className="text-ink-muted" aria-hidden />
      <h2 className="text-base font-semibold">{title}</h2>
      {children && <p className="max-w-md text-ink-muted">{children}</p>}
      {action}
    </div>
  );
}

export function Notice({ tone, children }: { tone: "success" | "danger" | "warning"; children: React.ReactNode }) {
  const look = { success: "bg-success-soft text-success", danger: "bg-danger-soft text-danger", warning: "bg-warning-soft text-warning" }[tone];
  const Icon = tone === "success" ? CircleCheck : CircleAlert;
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={`flex items-start gap-2 rounded-control px-3 py-2 ${look}`}>
      <Icon size={18} className="mt-1 shrink-0" aria-hidden />
      <div>{children}</div>
    </div>
  );
}
