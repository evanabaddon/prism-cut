export type CasefileVisualStyleId =
  | "noir-crime"
  | "keraton-manuscript"
  | "cold-archive"
  | "sepia-folklore";

export interface CasefileThemePalette {
  id: CasefileVisualStyleId;
  bgBase: string;
  bgSurface: string;
  gridColor: string;
  beamPrimary: string;
  beamSecondary: string;
  accent: string;
  secondary: string;
  paperLight: string;
  paperMid: string;
  paperDark: string;
  inkDark: string;
  inkMuted: string;
  textLight: string;
  captionMode: "pill" | "gold-glow" | "cyan-underline" | "ink-ribbon";
  fontDisplay: string;
  fontMono: string;
}

export const CASEFILE_VISUAL_STYLES: Record<
  CasefileVisualStyleId,
  CasefileThemePalette
> = {
  "noir-crime": {
    id: "noir-crime",
    bgBase: "#080A0F",
    bgSurface: "#12151E",
    gridColor: "rgba(255,255,255,0.032)",
    beamPrimary: "rgba(245, 158, 11, 0.14)",
    beamSecondary: "rgba(220, 38, 38, 0.08)",
    accent: "#DC2626",
    secondary: "#F59E0B",
    paperLight: "#F6EFE0",
    paperMid: "#EAE0CA",
    paperDark: "#DFD2B6",
    inkDark: "#1B1611",
    inkMuted: "#5C4E3E",
    textLight: "#F8F3E8",
    captionMode: "pill",
    fontDisplay: "'Georgia', 'Times New Roman', serif",
    fontMono: "'Consolas', 'Courier New', monospace",
  },
  "keraton-manuscript": {
    id: "keraton-manuscript",
    bgBase: "#0F0A07",
    bgSurface: "#1B130D",
    gridColor: "rgba(217, 155, 62, 0.048)",
    beamPrimary: "rgba(234, 179, 8, 0.16)",
    beamSecondary: "rgba(153, 27, 27, 0.12)",
    accent: "#B45309",
    secondary: "#F5C451",
    paperLight: "#F5E9CE",
    paperMid: "#E6D2AC",
    paperDark: "#D4B98A",
    inkDark: "#24160B",
    inkMuted: "#61472E",
    textLight: "#FBF4E4",
    captionMode: "gold-glow",
    fontDisplay: "'Georgia', 'Palatino Linotype', serif",
    fontMono: "'Consolas', 'Courier New', monospace",
  },
  "cold-archive": {
    id: "cold-archive",
    bgBase: "#060C14",
    bgSurface: "#0E1929",
    gridColor: "rgba(56, 189, 248, 0.05)",
    beamPrimary: "rgba(56, 189, 248, 0.14)",
    beamSecondary: "rgba(14, 165, 233, 0.08)",
    accent: "#0284C7",
    secondary: "#38BDF8",
    paperLight: "#E8EFF6",
    paperMid: "#D8E4EF",
    paperDark: "#C2D3E3",
    inkDark: "#0F172A",
    inkMuted: "#475569",
    textLight: "#F0F9FF",
    captionMode: "cyan-underline",
    fontDisplay: "'Segoe UI', system-ui, sans-serif",
    fontMono: "'Consolas', 'Courier New', monospace",
  },
  "sepia-folklore": {
    id: "sepia-folklore",
    bgBase: "#120E0A",
    bgSurface: "#1D1711",
    gridColor: "rgba(230, 211, 179, 0.04)",
    beamPrimary: "rgba(217, 119, 6, 0.14)",
    beamSecondary: "rgba(180, 83, 9, 0.09)",
    accent: "#C2410C",
    secondary: "#EAB308",
    paperLight: "#F2E6CF",
    paperMid: "#E3D1B1",
    paperDark: "#CEB790",
    inkDark: "#231911",
    inkMuted: "#64503B",
    textLight: "#F6ECDC",
    captionMode: "ink-ribbon",
    fontDisplay: "'Georgia', 'Times New Roman', serif",
    fontMono: "'Consolas', 'Courier New', monospace",
  },
};
