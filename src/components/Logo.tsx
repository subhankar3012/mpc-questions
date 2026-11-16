import { Link } from "react-router-dom";
import { cn } from "@/utils/cn";
import { BrandLogo } from "./BrandLogo";

export function LogoMark({
  className,
  inverted = false,
}: {
  className?: string;
  inverted?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative grid h-9 w-9 place-items-center rounded-xl bg-transparent shrink-0 transition-transform duration-200 group-hover:scale-105",
        className,
      )}
      aria-hidden="true"
    >
      <BrandLogo
        variant={inverted ? "symbol-white" : "symbol"}
        className="h-full w-full object-contain drop-shadow-xs"
        width={36}
        height={36}
      />
    </div>
  );
}

export interface LogoProps {
  to?: string;
  className?: string;
  suffix?: string;
  showSubtext?: boolean;
  inverted?: boolean;
  variant?: "horizontal" | "mark";
  onClick?: () => void;
}

export function Logo({
  to = "/",
  className,
  suffix,
  showSubtext = false,
  inverted = false,
  variant = "horizontal",
  onClick,
}: LogoProps) {
  const handleClick = () => {
    onClick?.();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <Link
      to={to}
      onClick={handleClick}
      className={cn(
        "group inline-flex items-center gap-2.5 rounded-xl p-1 -m-1 transition-all duration-150 select-none cursor-pointer",
        inverted
          ? "hover:bg-white/[0.08] active:scale-[0.98] focus-visible:ring-white"
          : "hover:bg-[#081C2C]/[0.04] active:scale-[0.98] focus-visible:ring-[#2563EB]",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
        className,
      )}
      title="MPC Questions: Home"
      aria-label="MPC Questions: Home"
    >
      {variant === "horizontal" ? (
        <div className="flex items-center gap-2">
          {/* Explicit width and height for Zero CLS */}
          <div className="h-7 sm:h-8.5 w-[116px] sm:w-[145px] flex items-center shrink-0">
            <BrandLogo
              variant={inverted ? "white" : "horizontal"}
              className="h-full w-full object-contain"
              width={158}
              height={38}
            />
          </div>
          {suffix && (
            <span
              className={cn(
                "rounded px-1.5 py-0.5 text-[9px] sm:text-[10px] font-mono font-bold tracking-wider shrink-0",
                inverted ? "bg-white/20 text-white" : "bg-[#081C2C] text-white",
              )}
            >
              {suffix}
            </span>
          )}
          {showSubtext && (
            <div className="hidden sm:flex border-l border-[#D9DEE5] pl-2.5 flex-col justify-center">
              <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#667085]">
                Archive
              </span>
            </div>
          )}
        </div>
      ) : (
        <>
          <LogoMark className="h-8 w-8 sm:h-9 sm:w-9" inverted={inverted} />
          <div className="flex flex-col justify-center">
            <div className="flex items-center gap-1.5 leading-tight">
              <span
                className={cn(
                  "text-[15px] sm:text-[16px] font-extrabold tracking-tight transition-colors duration-150",
                  inverted
                    ? "text-white group-hover:text-blue-300"
                    : "text-[#081C2C] group-hover:text-[#2563EB]",
                )}
              >
                MPC{" "}
                <span className={inverted ? "text-blue-400" : "text-[#2563EB]"}>
                  Questions
                </span>
              </span>
              {suffix && (
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 text-[9px] sm:text-[10px] font-mono font-bold tracking-wider",
                    inverted
                      ? "bg-white/20 text-white"
                      : "bg-[#081C2C] text-white",
                  )}
                >
                  {suffix}
                </span>
              )}
            </div>
            {showSubtext && (
              <span
                className={cn(
                  "text-[9px] font-mono uppercase tracking-wider",
                  inverted ? "text-slate-400" : "text-[#667085]",
                )}
              >
                MPC Autonomous College • Archive
              </span>
            )}
          </div>
        </>
      )}
    </Link>
  );
}
