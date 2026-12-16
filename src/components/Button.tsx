import { Loader2 } from "lucide-react";
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Link, type LinkProps } from "react-router-dom";
import { cn } from "@/utils/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "success" | "dark";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex select-none items-center justify-center gap-2 rounded-[8px] font-medium transition-colors duration-150 disabled:pointer-events-none disabled:opacity-40 whitespace-nowrap text-sm cursor-pointer";

const variants: Record<Variant, string> = {
  primary: "bg-[#081C2C] text-white hover:bg-[#2563EB]",
  secondary: "bg-white text-[#081C2C] border border-[#D9DEE5] hover:border-[#081C2C]/40 hover:bg-[#F7F7F4]",
  ghost: "text-[#475569] hover:bg-[#F7F7F4] hover:text-[#081C2C]",
  danger: "bg-red-50 text-red-700 hover:bg-red-100 border border-red-200",
  success: "bg-emerald-600 text-white hover:bg-emerald-700",
  dark: "bg-[#081C2C] text-white hover:bg-[#05131E]",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3 text-xs",
  md: "h-10 px-4 text-sm",
  lg: "h-11 px-5 text-sm font-semibold",
};

export const buttonClass = (variant: Variant = "primary", size: Size = "md", className?: string) =>
  cn(base, variants[variant], sizes[size], className);

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
};

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant = "primary", size = "md", loading, icon, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button ref={ref} className={buttonClass(variant, size, className)} disabled={disabled || loading} {...rest}>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
});

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  icon,
  children,
  ...rest
}: LinkProps & { variant?: Variant; size?: Size; icon?: ReactNode }) {
  return (
    <Link className={buttonClass(variant, size, className)} {...rest}>
      {icon}
      {children}
    </Link>
  );
}
