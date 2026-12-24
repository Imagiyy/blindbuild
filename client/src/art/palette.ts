import type { Color } from "@bb/shared";

export interface ToneSet {
  base: string;
  light: string;
  dark: string;
  accent: string;
}

export const OUTLINE = "#2A2536";

const COLOR_TONES: Record<Color, ToneSet> = {
  red: {
    base: "#EF5350",
    light: "#FF8A80",
    dark: "#C62828",
    accent: "#FFDAD6",
  },
  blue: {
    base: "#3B82F6",
    light: "#93C5FD",
    dark: "#1D4ED8",
    accent: "#DBEAFE",
  },
  green: {
    base: "#34A853",
    light: "#86EFAC",
    dark: "#15803D",
    accent: "#DCFCE7",
  },
  yellow: {
    base: "#FACC15",
    light: "#FEF08A",
    dark: "#CA8A04",
    accent: "#FEF9C3",
  },
  white: {
    base: "#F4F5F7",
    light: "#FFFFFF",
    dark: "#CBD5E1",
    accent: "#E2E8F0",
  },
  black: {
    base: "#3F3D4D",
    light: "#68647A",
    dark: "#23212E",
    accent: "#9894AB",
  },
  brown: {
    base: "#B57845",
    light: "#D7A271",
    dark: "#7C4D25",
    accent: "#F0D5B8",
  },
};

export function getTone(color: Color | undefined, fallback: Color): ToneSet {
  return COLOR_TONES[color ?? fallback];
}

export function getColorSwatchHex(color: Color | undefined): string {
  if (!color) return "#CBD5E1";
  return COLOR_TONES[color].base;
}
