import { Link } from "react-router-dom";
import { cn } from "@/utils/cn";

export function LogoMark({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative grid h-8 w-8 place-items-center rounded-lg bg-[#081C2C] text-white shadow-xs shrink-0",
        className,
      )}
      aria-hidden="true"
    >
      <svg
        className="h-4.5 w-4.5"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M6 3.5C4.89543 3.5 4 4.39543 4 5.5V18.5C4 19.6046 4.89543 20.5 6 20.5H18C19.1046 20.5 20 19.6046 20 18.5V9.5L14 3.5H6Z"
          stroke="white"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M14 3.5V8.5C14 9.05228 14.4477 9.5 15 9.5H20"
          stroke="#3B82F6"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M8 12.5H16M8 16H13"
          stroke="#93C5FD"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

export function Logo({
  to = "/",
  className,
  suffix,
  showSubtext = true,
}: {
  to?: string;
  className?: string;
  suffix?: string;
  showSubtext?: boolean;
}) {
  return (
    <Link
      to={to}
      className={cn(
        "group flex items-center gap-2.5 transition-opacity hover:opacity-90 select-none",
        className,
      )}
      aria-label="MPC Questions - University Archive Home"
    >
      <LogoMark />
      <div className="flex flex-col">
        <div className="flex items-center gap-1.5 leading-tight">
          <span className="text-[17px] font-extrabold tracking-tight text-[#081C2C]">
            MPC <span className="text-[#2563EB]">Questions</span>
          </span>
          {suffix && (
            <span className="rounded bg-[#081C2C] px-1.5 py-0.5 text-[10px] font-mono font-bold text-white tracking-wider">
              {suffix}
            </span>
          )}
        </div>
        {showSubtext && (
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#667085]">
            MPC Autonomous College • Archive
          </span>
        )}
      </div>
    </Link>
  );
}
