import { Link, useNavigate } from "react-router-dom";
import { cn } from "@/utils/cn";
import { BrandLogo } from "./BrandLogo";

export function LogoMark({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative grid h-9 w-9 place-items-center rounded-xl bg-transparent shrink-0 transition-transform duration-200 group-hover:scale-105",
        className,
      )}
      aria-hidden="true"
    >
      <BrandLogo variant="symbol" className="h-full w-full object-contain drop-shadow-xs" />
    </div>
  );
}

export function Logo({
  to = "/",
  className,
  suffix,
  showSubtext = true,
  onClick,
}: {
  to?: string;
  className?: string;
  suffix?: string;
  showSubtext?: boolean;
  onClick?: () => void;
}) {
  const navigate = useNavigate();

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    onClick?.();
    navigate(to || "/");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <Link
      to={to}
      onClick={handleClick}
      className={cn(
        "group flex items-center gap-2.5 rounded-xl p-1.5 -m-1.5 transition-all duration-150 select-none cursor-pointer",
        "hover:bg-[#081C2C]/[0.04] active:scale-[0.98]",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2",
        className,
      )}
      title="MPC Questions — Home"
      aria-label="MPC Questions — Home"
    >
      <LogoMark className="h-9 w-9 sm:h-10 sm:w-10" />
      <div className="flex flex-col justify-center">
        <div className="flex items-center gap-1.5 leading-tight">
          <span className="text-[17px] font-extrabold tracking-tight text-[#081C2C] transition-colors duration-150 group-hover:text-[#2563EB]">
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
