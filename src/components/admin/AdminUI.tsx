import { forwardRef, useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { CheckCircle2, CircleHelp, Clock3, CircleAlert, FileSearch, LoaderCircle, type LucideIcon } from "lucide-react";
import { Button as BaseButton } from "@/components/Button";
import { cn } from "@/utils/cn";

export { Modal as Dialog } from "@/components/Modal";
export { useToast, ToastProvider } from "@/components/Toast";
export { SelectDropdown as Select } from "@/components/SelectDropdown";
export { Skeleton, ErrorState } from "@/components/States";

type Variant = "primary" | "secondary" | "quiet" | "danger";
type ActionProps = Omit<ComponentProps<typeof BaseButton>, "variant"> & { variant?: Variant };
export const Button = forwardRef<HTMLButtonElement, ActionProps>(function Button(
  { variant = "primary", className, ...props }, ref
) {
  return <BaseButton ref={ref} variant={variant === "quiet" ? "ghost" : variant}
    className={cn("admin-button", className)} data-variant={variant} {...props} />;
});

export const Input = forwardRef<HTMLInputElement, ComponentProps<"input">>(function Input(
  { className, ...props }, ref
) {
  return <input ref={ref} className={cn("admin-input", className)} {...props} />;
});

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("admin-card", className)} {...props} />;
}

export function Table({ className, ...props }: ComponentProps<"table">) {
  return <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={props["aria-label"]}>
    <table className={cn("admin-table", className)} {...props} />
  </div>;
}

const states = {
  done: [CheckCircle2, "Done"], pending: [Clock3, "Pending"], failed: [CircleAlert, "Failed"],
  running: [LoaderCircle, "Running"], unknown: [CircleHelp, "Unknown"],
} as const;
type State = keyof typeof states;
export function Badge({ status, children }: { status: State; children?: ReactNode }) {
  const [Icon, label] = states[status];
  return <span className="admin-badge" data-state={status}><Icon size={15} aria-hidden />{children ?? label}</span>;
}

export function JobBadge({ status }: {status: string}) {
  const state = status === "ongoing" ? "running" : status;
  return <Badge status={Object.prototype.hasOwnProperty.call(states, state) ? state as State : "unknown"} />;
}

export function useVisibleTab(active: string) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const bar = ref.current;
    const tab = bar?.querySelector<HTMLElement>('[aria-pressed="true"],[aria-current="location"]');
    if (!bar || !tab || bar.scrollWidth <= bar.clientWidth) return;
    const item = tab.getBoundingClientRect();
    const bounds = bar.getBoundingClientRect();
    if (item.left < bounds.left || item.right > bounds.right) {
      bar.scrollLeft += item.left - bounds.left - (bounds.width - item.width) / 2;
    }
  }, [active]);
  return ref;
}

export function Tabs<T extends string>({ label, items, value, onChange }: {
  label: string;
  items: readonly { id: T; label: string; icon: LucideIcon }[];
  value: T;
  onChange: (id: T) => void;
}) {
  const ref = useVisibleTab(value);
  return <nav ref={ref} aria-label={label} className="admin-tabs">
    {items.map(({id, label: text, icon: Icon}) => (
      <button type="button" key={id} aria-pressed={id === value} onClick={() => onChange(id)}>
        <Icon aria-hidden size={16} />{text}
      </button>
    ))}
  </nav>;
}

export function EmptyState({ title, message }: {title: string; message: string}) {
  return <Card role="status" className="p-8 text-center">
    <FileSearch size={24} aria-hidden className="mx-auto text-slate-500" />
    <h3 className="mt-3 text-base">{title}</h3>
    <p className="mt-1 text-sm text-slate-600">{message}</p>
  </Card>;
}

const recordStates: Record<string, State> = {
  approved: "done", published: "done", resolved: "done", pending: "pending", draft: "pending",
  unread: "pending", in_progress: "running", rejected: "failed", failed: "failed",
};
export function RecordBadge({ status }: { status: string }) {
  const text = (status || "unknown").replace(/_/g, " ");
  return <Badge status={recordStates[status] ?? "unknown"}>{text[0].toUpperCase() + text.slice(1)}</Badge>;
}
