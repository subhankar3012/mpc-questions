import { ChevronDown } from "lucide-react";
import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/utils/cn";

const control =
  "w-full rounded-md border border-line-strong bg-white px-3 text-[14px] text-ink placeholder:text-muted/70 transition-colors focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:bg-[#f5f4ef] disabled:text-muted disabled:border-line disabled:cursor-not-allowed";

type FieldWrapProps = {
  label: string;
  hint?: string;
  error?: string;
  children: (id: string) => ReactNode;
  className?: string;
  srOnlyLabel?: boolean;
};

export function FieldWrap({ label, hint, error, children, className, srOnlyLabel }: FieldWrapProps) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className={cn("text-xs font-semibold uppercase tracking-wider text-ink-soft", srOnlyLabel && "sr-only")}>
        {label}
      </label>
      {children(id)}
      {error ? <p className="text-xs text-danger">{error}</p> : hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

type Option = { value: string; label: string };

export function SelectField({
  label,
  options,
  placeholder,
  error,
  hint,
  className,
  srOnlyLabel,
  disabled,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  options: Option[];
  placeholder?: string;
  error?: string;
  hint?: string;
  srOnlyLabel?: boolean;
}) {
  return (
    <FieldWrap label={label} error={error} hint={hint} className={className} srOnlyLabel={srOnlyLabel}>
      {(id) => (
        <div className="relative">
          <select
            id={id}
            disabled={disabled}
            className={cn(control, "h-10 appearance-none pr-9", error && "border-danger", disabled && "opacity-60")}
            aria-invalid={!!error}
            {...rest}
          >
            {placeholder !== undefined && <option value="">{placeholder}</option>}
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <ChevronDown
            className={cn("pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted", disabled && "opacity-40")}
            aria-hidden
          />
        </div>
      )}
    </FieldWrap>
  );
}

export function InputField({
  label,
  error,
  hint,
  className,
  disabled,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string }) {
  return (
    <FieldWrap label={label} error={error} hint={hint} className={className}>
      {(id) => (
        <input
          id={id}
          disabled={disabled}
          className={cn(control, "h-10", error && "border-danger", disabled && "opacity-60")}
          aria-invalid={!!error}
          {...rest}
        />
      )}
    </FieldWrap>
  );
}

export function TextareaField({
  label,
  error,
  hint,
  className,
  disabled,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; error?: string; hint?: string }) {
  return (
    <FieldWrap label={label} error={error} hint={hint} className={className}>
      {(id) => (
        <textarea
          id={id}
          disabled={disabled}
          className={cn(control, "min-h-[120px] py-2.5", error && "border-danger", disabled && "opacity-60")}
          aria-invalid={!!error}
          {...rest}
        />
      )}
    </FieldWrap>
  );
}
