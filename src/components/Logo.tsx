import { FileText } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/utils/cn";

export function LogoMark({ className }: { className?: string }) {
  return (
    <span className={cn("grid h-7 w-7 place-items-center rounded bg-ink text-white", className)} aria-hidden>
      <FileText className="h-4 w-4" />
    </span>
  );
}

export function Logo({ to = "/", className, suffix }: { to?: string; className?: string; suffix?: string }) {
  return (
    <Link to={to} className={cn("flex items-center gap-2 rounded transition-opacity hover:opacity-85", className)} aria-label="MPC Questions home">
      <LogoMark />
      <span className="text-[17px] font-bold tracking-tight text-ink">
        MPC <span className="font-normal text-ink-soft">Questions</span>
        {suffix && (
          <span className="ml-1.5 rounded bg-ink px-1.5 py-0.5 align-middle text-[11px] font-medium text-white">
            {suffix}
          </span>
        )}
      </span>
    </Link>
  );
}
