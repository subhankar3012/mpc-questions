import { cn } from "@/utils/cn";
import logoFull from "@/assets/brand/mpc-logo-full.webp";
import logoWordmark from "@/assets/brand/mpc-logo-wordmark.webp";
import logoHorizontal from "@/assets/brand/mpc-logo-horizontal.webp";
import logoSymbol from "@/assets/brand/mpc-logo-symbol.webp";

export type BrandLogoVariant = "full" | "wordmark" | "horizontal" | "symbol";

export interface BrandLogoProps {
  variant?: BrandLogoVariant;
  className?: string;
  alt?: string;
  loading?: "eager" | "lazy";
  height?: number | string;
  width?: number | string;
}

const LOGO_SOURCES: Record<BrandLogoVariant, string> = {
  full: logoFull,
  wordmark: logoWordmark,
  horizontal: logoHorizontal,
  symbol: logoSymbol,
};

const DEFAULT_DIMENSIONS: Record<BrandLogoVariant, { width: number; height: number }> = {
  horizontal: { width: 340, height: 90 },
  symbol: { width: 512, height: 512 },
  full: { width: 400, height: 440 },
  wordmark: { width: 400, height: 380 },
};

export function BrandLogo({
  variant = "horizontal",
  className,
  alt = "MPC Questions Official Brand Logo",
  loading = "eager",
  height,
  width,
}: BrandLogoProps) {
  const src = LOGO_SOURCES[variant];
  const dims = DEFAULT_DIMENSIONS[variant];

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      width={width ?? dims.width}
      height={height ?? dims.height}
      className={cn("object-contain select-none", className)}
    />
  );
}
