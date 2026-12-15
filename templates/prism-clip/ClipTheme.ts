export const CLIP_THEME_PRESETS = [
  "citrus-pulse",
  "emerald-bounce",
  "cobalt-spark",
  "crimson-noir",
  "noir-dossier",
  "violet-neon",
  "monochrome-clean",
] as const;

export const CLIP_LAYOUTS = ["clean-modern", "pop-kinetic", "editorial-frame"] as const;

export type ClipThemePresetId = (typeof CLIP_THEME_PRESETS)[number];
export type ClipLayoutId = (typeof CLIP_LAYOUTS)[number];

export interface ClipThemeTokens {
  primary: string;
  secondary: string;
  text: string;
  activeText: string;
  surface: string;
  border: string;
  glow: string;
  damping: number;
  stiffness: number;
  fontFamily: string;
}

const SANS_FALLBACK = '"Helvetica Neue", Arial, sans-serif';

const PRESETS: Record<ClipThemePresetId, ClipThemeTokens> = {
  "citrus-pulse": {
    primary: "#FF6B00",
    secondary: "#FFB300",
    text: "#FFFFFF",
    activeText: "#FFFFFF",
    surface: "rgba(20, 16, 12, 0.78)",
    border: "rgba(255, 179, 0, 0.45)",
    glow: "rgba(255, 107, 0, 0.45)",
    damping: 14,
    stiffness: 220,
    fontFamily: `"Plus Jakarta Sans", Inter, ${SANS_FALLBACK}`,
  },
  "emerald-bounce": {
    primary: "#10B981",
    secondary: "#A3E635",
    text: "#FFFFFF",
    activeText: "#052E16",
    surface: "rgba(10, 24, 18, 0.78)",
    border: "rgba(163, 230, 53, 0.45)",
    glow: "rgba(16, 185, 129, 0.45)",
    damping: 11,
    stiffness: 180,
    fontFamily: `Outfit, Inter, ${SANS_FALLBACK}`,
  },
  "cobalt-spark": {
    primary: "#2563EB",
    secondary: "#38BDF8",
    text: "#FFFFFF",
    activeText: "#FFFFFF",
    surface: "rgba(11, 18, 32, 0.82)",
    border: "rgba(56, 189, 248, 0.45)",
    glow: "rgba(37, 99, 235, 0.45)",
    damping: 16,
    stiffness: 240,
    fontFamily: `"Space Grotesk", Inter, ${SANS_FALLBACK}`,
  },
  "crimson-noir": {
    primary: "#E11D48",
    secondary: "#FB7185",
    text: "#FFF1F2",
    activeText: "#FFFFFF",
    surface: "rgba(15, 10, 14, 0.86)",
    border: "rgba(251, 113, 133, 0.45)",
    glow: "rgba(225, 29, 72, 0.5)",
    damping: 20,
    stiffness: 170,
    fontFamily: `Montserrat, "DM Sans", ${SANS_FALLBACK}`,
  },
  "noir-dossier": {
    primary: "#DC2626",
    secondary: "#F59E0B",
    text: "#F8F3E8",
    activeText: "#FFFFFF",
    surface: "rgba(9, 11, 16, 0.9)",
    border: "rgba(245, 158, 11, 0.4)",
    glow: "rgba(220, 38, 38, 0.52)",
    damping: 18,
    stiffness: 145,
    fontFamily: 'Georgia, "Times New Roman", serif',
  },
  "violet-neon": {
    primary: "#7C3AED",
    secondary: "#EC4899",
    text: "#FFFFFF",
    activeText: "#FFFFFF",
    surface: "rgba(18, 12, 32, 0.82)",
    border: "rgba(236, 72, 153, 0.45)",
    glow: "rgba(124, 58, 237, 0.5)",
    damping: 12,
    stiffness: 210,
    fontFamily: `Sora, Inter, ${SANS_FALLBACK}`,
  },
  "monochrome-clean": {
    primary: "#FFFFFF",
    secondary: "#D4D4D8",
    text: "#FFFFFF",
    activeText: "#09090B",
    surface: "rgba(24, 24, 27, 0.82)",
    border: "rgba(255, 255, 255, 0.25)",
    glow: "rgba(255, 255, 255, 0.25)",
    damping: 22,
    stiffness: 200,
    fontFamily: `Inter, ${SANS_FALLBACK}`,
  },
};

export function resolveClipTheme(
  preset: ClipThemePresetId,
  customPrimaryColor?: string,
  customSecondaryColor?: string,
): ClipThemeTokens {
  const base = PRESETS[preset] ?? PRESETS["citrus-pulse"];
  return {
    ...base,
    primary: customPrimaryColor?.trim() || base.primary,
    secondary: customSecondaryColor?.trim() || base.secondary,
  };
}

export interface ClipSafeZone {
  /** Scale unit: 1 = a 1080 px short side. */
  u: number;
  top: number;
  bottom: number;
  left: number;
  right: number;
  captionBottom: number;
  captionMaxWidth: number;
  portrait: boolean;
}

/** Platform-chrome-safe margins: 9:16 keeps clear of Reels/Shorts/TikTok buttons and description. */
export function clipSafeZone(width: number, height: number): ClipSafeZone {
  const u = Math.min(width, height) / 1080;
  const ratio = height / width;
  if (ratio > 1.5) {
    return { u, top: 180 * u, bottom: 340 * u, left: 64 * u, right: 140 * u, captionBottom: 420 * u, captionMaxWidth: 860 * u, portrait: true };
  }
  if (ratio > 0.9) {
    return { u, top: 90 * u, bottom: 150 * u, left: 64 * u, right: 64 * u, captionBottom: 200 * u, captionMaxWidth: 900 * u, portrait: true };
  }
  return { u, top: 60 * u, bottom: 70 * u, left: 90 * u, right: 90 * u, captionBottom: 110 * u, captionMaxWidth: 1500 * u, portrait: false };
}
