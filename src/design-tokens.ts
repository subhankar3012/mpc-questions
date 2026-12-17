export const COLORS = {
  navy: "#0B2D5B",
  navyDark: "#081E3D",
  navyLight: "#133E75",
  blue: "#2563EB",
  blueHover: "#1D4ED8",
  blueLight: "#60A5FA",
  offWhite: "#F8FAFC",
  white: "#FFFFFF",
  ink: "#1F2937",
  inkLight: "#374151",
  greyMuted: "#64748B",
  greyLight: "#94A3B8",
  borderLight: "#E2E8F0",
  borderDark: "rgba(255, 255, 255, 0.12)",
  yellow: "#FACC15",
  hookBlack: "#05080F",
  red: "#EF4444",
  green: "#16A34A",
} as const;

export const FONTS = {
  sans: "'Plus Jakarta Sans', 'Noto Sans Oriya', sans-serif",
  serif: "'Newsreader', 'Noto Sans Oriya', serif",
  mono: "'JetBrains Mono', monospace",
  odia: "'Noto Sans Oriya', sans-serif",
} as const;

export const SHADOWS = {
  card: "0 4px 20px -2px rgba(11, 45, 91, 0.08), 0 2px 6px -1px rgba(0, 0, 0, 0.04)",
  cardHover: "0 12px 30px -4px rgba(11, 45, 91, 0.12), 0 4px 10px -2px rgba(0, 0, 0, 0.06)",
  floating: "0 25px 50px -12px rgba(11, 45, 91, 0.25)",
  glowBlue: "0 0 24px rgba(37, 99, 235, 0.35)",
  glowRed: "0 0 20px rgba(239, 68, 68, 0.35)",
} as const;

export const LAYOUT = {
  wideWidth: 1440,
  narrowWidth: 760,
  safeZone: {
    minX: 64,
    maxX: 1016,
    minY: 250,
    maxY: 1540,
  },
} as const;
