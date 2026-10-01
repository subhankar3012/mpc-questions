import { motion } from "framer-motion";
import { NavLink } from "react-router-dom";
import { cn } from "@/utils/cn";

/**
 * Animated SVG Heart with 3D specular highlight and heartbeat animation.
 * Solid, vivid colors (never washes out or relies on fragile defs/IDs).
 */
export function AnimatedHeartSvg({
  size = 20,
  color = "rose",
  className,
}: {
  size?: number;
  color?: "rose" | "white";
  className?: string;
}) {
  const isWhite = color === "white";

  return (
    <motion.span
      className={cn("relative inline-flex items-center justify-center shrink-0", className)}
      animate={{
        scale: [1, 1.22, 1.05, 1.16, 1],
      }}
      transition={{
        duration: 1.4,
        ease: "easeInOut",
        repeat: Infinity,
        repeatDelay: 0.3,
      }}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        width={size}
        height={size}
        className={cn(
          "relative z-10",
          isWhite
            ? "drop-shadow-[0_0_6px_rgba(255,255,255,0.85)]"
            : "drop-shadow-[0_0_8px_rgba(244,63,94,0.8)]"
        )}
        fill="none"
      >
        {/* Solid Heart Geometry */}
        <path
          d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
          fill={isWhite ? "#FFFFFF" : "#FF1E56"}
          stroke={isWhite ? "rgba(255,255,255,0.9)" : "#BE123C"}
          strokeWidth="0.8"
        />

        {/* Specular 3D Highlight Arc (glossy curve) */}
        <path
          d="M6 7.8c0-1.6 1.2-2.9 2.8-2.9.8 0 1.5.3 2 .8"
          fill="none"
          stroke={isWhite ? "rgba(255,255,255,0.6)" : "rgba(255,255,255,0.92)"}
          strokeWidth="1.2"
          strokeLinecap="round"
        />

        {/* Sparkle dot on gloss reflection */}
        <circle
          cx="7.8"
          cy="6.2"
          r="0.8"
          fill={isWhite ? "rgba(255,255,255,0.9)" : "#FFFFFF"}
        />
      </svg>
    </motion.span>
  );
}

/**
 * Animated glowing heart with outer pulse ring aura.
 */
export function GlowingHeart({
  variant = "navbar",
  color = "rose",
  className,
}: {
  variant?: "navbar" | "button";
  color?: "rose" | "white";
  className?: string;
}) {
  const size = variant === "navbar" ? 18 : 22;

  return (
    <span className={cn("relative inline-flex items-center justify-center shrink-0", className)}>
      {/* Outer pulsing neon ring */}
      <span className="absolute inset-0 -m-1 animate-heart-ping rounded-full bg-rose-500/25" />
      <span
        className="absolute inset-0 -m-1 animate-heart-ping rounded-full bg-rose-400/15"
        style={{ animationDelay: "0.5s" }}
      />

      <AnimatedHeartSvg size={size} color={color} />
    </span>
  );
}

/**
 * Mobile Navbar Heart Button:
 * Lives directly beside the Search icon on mobile header.
 * Eye-catching circular glowing badge with heartbeat animation.
 */
export function NavbarHeartLink() {
  return (
    <NavLink
      to="/donate"
      className={({ isActive }) =>
        cn(
          "group relative grid h-9 w-9 place-items-center rounded-full transition-all sm:hidden cursor-pointer",
          "bg-gradient-to-tr from-rose-600 via-red-500 to-pink-500 text-white",
          "shadow-[0_0_14px_rgba(244,63,94,0.6)] animate-glowing-outline",
          "hover:scale-110 active:scale-95",
          isActive && "ring-2 ring-white shadow-[0_0_20px_rgba(244,63,94,0.9)]"
        )
      }
      aria-label="Support the MPC Questions Archive"
      title="Support the Archive ❤️"
    >
      {/* Expanding ripple aura */}
      <span className="pointer-events-none absolute inset-0 -m-1 rounded-full border border-rose-300/60 animate-ping opacity-40" />

      {/* Crisp beating white heart with gloss */}
      <AnimatedHeartSvg size={18} color="white" />
    </NavLink>
  );
}

/**
 * Desktop & Tablet Navbar Support Button:
 * High-contrast, glowing pill with animated heart, light shimmer beam, and neon outline.
 * Replaces dull text link with a striking, premium CTA that never gets overlooked.
 */
export function NavbarSupportButton() {
  return (
    <NavLink
      to="/donate"
      className={({ isActive }) =>
        cn(
          "group relative hidden sm:inline-flex items-center gap-2 overflow-hidden rounded-full px-3.5 py-1.5 font-mono text-xs font-bold uppercase tracking-wider text-white transition-all cursor-pointer",
          "bg-gradient-to-r from-rose-600 via-red-500 to-rose-600",
          "shadow-[0_0_16px_rgba(244,63,94,0.5)] animate-glowing-outline",
          "hover:shadow-[0_0_26px_rgba(244,63,94,0.8)] hover:scale-[1.04] active:scale-[0.98]",
          isActive && "ring-2 ring-white/80 shadow-[0_0_24px_rgba(244,63,94,0.85)]"
        )
      }
      title="Support the Archive ❤️"
    >
      {/* Light sweep shimmer effect */}
      <span className="pointer-events-none absolute inset-0 animate-cta-shimmer bg-gradient-to-r from-transparent via-white/25 to-transparent" />

      {/* Beating white heart with 3D gloss */}
      <AnimatedHeartSvg size={16} color="white" />

      {/* High-contrast bold label */}
      <span className="relative z-10 font-extrabold tracking-wide">SUPPORT</span>

      {/* Live pulse dot indicator */}
      <span className="relative z-10 flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
      </span>
    </NavLink>
  );
}

/**
 * Full CTA button with glowing heart used on the Donate page.
 */
export function DonationCtaButton({
  label = "Maine Pay Kar Diya (Get Certificate)",
  onClick,
  className,
}: {
  label?: string;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group relative flex h-12 w-full items-center justify-center gap-2.5 overflow-hidden rounded-2xl font-mono text-xs font-bold uppercase tracking-wider text-white shadow-lg transition-all cursor-pointer",
        "bg-gradient-to-r from-rose-600 via-red-500 to-rose-700",
        "animate-glowing-outline hover:shadow-[0_0_30px_rgba(244,63,94,0.6)]",
        "hover:scale-[1.01] active:scale-[0.98]",
        className
      )}
    >
      {/* Animated shimmer sweep */}
      <span className="pointer-events-none absolute inset-0 animate-cta-shimmer bg-gradient-to-r from-transparent via-white/20 to-transparent" />

      <AnimatedHeartSvg size={20} color="white" />
      <span className="relative z-10 font-bold">{label}</span>
    </button>
  );
}
