import { cn } from "@/utils/cn";
import logoHorizontalSvg from "@/assets/brand/mpc-logo-horizontal.svg";
import logoSymbolSvg from "@/assets/brand/mpc-logo-symbol.svg";
import logoWhiteSvg from "@/assets/brand/mpc-logo-white.svg";
import logoSymbolWhiteSvg from "@/assets/brand/mpc-logo-symbol-white.svg";
import logoAppIconSvg from "@/assets/brand/mpc-app-icon.svg";

export type BrandLogoVariant =
  | "full"
  | "wordmark"
  | "horizontal"
  | "symbol"
  | "white"
  | "symbol-white"
  | "app-icon";

export interface BrandLogoProps {
  variant?: BrandLogoVariant;
  className?: string;
  alt?: string;
  loading?: "eager" | "lazy";
  height?: number | string;
  width?: number | string;
}

const LOGO_SOURCES: Record<BrandLogoVariant, string> = {
  full: logoHorizontalSvg,
  wordmark: logoHorizontalSvg,
  horizontal: logoHorizontalSvg,
  symbol: logoSymbolSvg,
  white: logoWhiteSvg,
  "symbol-white": logoSymbolWhiteSvg,
  "app-icon": logoAppIconSvg,
};

const DEFAULT_DIMENSIONS: Record<BrandLogoVariant, { width: number; height: number }> = {
  horizontal: { width: 340, height: 82 },
  full: { width: 340, height: 82 },
  wordmark: { width: 340, height: 82 },
  white: { width: 340, height: 82 },
  symbol: { width: 512, height: 512 },
  "symbol-white": { width: 512, height: 512 },
  "app-icon": { width: 512, height: 512 },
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
