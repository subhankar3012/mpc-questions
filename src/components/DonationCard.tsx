import { motion } from "framer-motion";
import { cn } from "@/utils/cn";

export function DonationCard({ label, note, selected, onClick }: { label: string; note?: string; selected?: boolean; onClick: () => void }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "flex min-h-[76px] flex-col items-start justify-center rounded-2xl border px-4 py-3 text-left transition-colors",
        selected ? "border-brand bg-brand-soft ring-2 ring-brand/20" : "border-line bg-white hover:border-line-strong",
      )}
    >
      <span className="font-display text-2xl font-bold tracking-tight">{label}</span>
      {note && <span className="text-[13px] text-muted">{note}</span>}
    </motion.button>
  );
}
