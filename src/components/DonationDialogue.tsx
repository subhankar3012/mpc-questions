import { ArrowRight, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { useRandomDonationDialogue } from "@/services/donationService";
import { cn } from "@/utils/cn";

interface DonationDialogueProps {
  className?: string;
  linkToDonate?: boolean;
}

/**
 * Renders a single random Odia/student-relatable dialogue on each page load.
 * Shared across the Support page (near CTA) and the Question Paper Viewer page (near Download/Support).
 */
export function DonationDialogue({ className, linkToDonate = false }: DonationDialogueProps) {
  const { dialogue } = useRandomDonationDialogue();

  if (!dialogue) return null;

  const cardContent = (
    <div
      className={cn(
        "group relative rounded-xl border border-[#D9DEE5] bg-white/95 p-3 sm:p-3.5 shadow-2xs transition-all",
        linkToDonate
          ? "hover:border-[#2563EB] hover:bg-blue-50/40 hover:shadow-paper cursor-pointer"
          : "border-blue-100/80 bg-blue-50/30",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-1.5 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
          <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-[#2563EB] shrink-0" />
          <span>MPCian Note</span>
        </div>

        {linkToDonate && (
          <span className="inline-flex items-center gap-0.5 font-mono text-[10px] font-bold text-[#667085] group-hover:text-[#2563EB] transition-colors">
            <span>Support</span>
            <ArrowRight className="h-2.5 w-2.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        )}
      </div>

      <p className="text-xs sm:text-[13px] font-medium text-[#081C2C] italic leading-relaxed font-odia">
        "{dialogue}"
      </p>
    </div>
  );

  if (linkToDonate) {
    return (
      <Link to="/donate" className="block w-full text-inherit no-underline">
        {cardContent}
      </Link>
    );
  }

  return cardContent;
}
