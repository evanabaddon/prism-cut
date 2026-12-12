# Prism Cut — Color Themes, Layout Templates & Safe Zones

Use this reference to wire selectable color presets, custom hex overrides, and
layout templates into a Remotion composition's Zod schema (`defaultProps`) so
users can switch looks live in Remotion Studio or via prompt instructions.

---

## 1. Built-In Color Theme Presets

| Preset ID | Primary Accent | Secondary / Highlight | Text | Card Surface | Motion Spring (`damping`, `stiffness`) | Font Pairing (`@remotion/google-fonts`) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `citrus-pulse` | `#FF6B00` | `#FFB300` | `#FFFFFF` | `rgba(20, 16, 12, 0.78)` | `damping: 14, stiffness: 220` (snappy pop) | `Plus Jakarta Sans` (800) / `Inter` |
| `emerald-bounce` | `#10B981` | `#A3E635` | `#FFFFFF` | `rgba(10, 24, 18, 0.78)` | `damping: 11, stiffness: 180` (rubbery bounce) | `Outfit` (800) / `Inter` |
| `cobalt-spark` | `#2563EB` | `#38BDF8` | `#FFFFFF` | `rgba(11, 18, 32, 0.82)` | `damping: 16, stiffness: 240` (crisp tech) | `Space Grotesk` (700) / `Inter` |
| `crimson-noir` | `#E11D48` | `#FB7185` | `#FFF1F2` | `rgba(15, 10, 14, 0.86)` | `damping: 20, stiffness: 170` (cinematic) | `Montserrat` (800) / `DM Sans` |
| `noir-dossier` | `#DC2626` | `#F59E0B` | `#F8F3E8` | `rgba(9, 11, 16, 0.90)` | `damping: 18, stiffness: 145` (suspense) | `Georgia` (700) / `JetBrains Mono` |
| `violet-neon` | `#7C3AED` | `#EC4899` | `#FFFFFF` | `rgba(18, 12, 32, 0.82)` | `damping: 12, stiffness: 210` (energetic) | `Sora` (800) / `Inter` |
| `monochrome-clean` | `#FFFFFF` | `#E4E4E7` | `#FFFFFF` | `rgba(24, 24, 27, 0.80)` | `damping: 22, stiffness: 200` (minimal Apple) | `Inter` (800) / `Inter` |

### Custom Hex Override Rule
Any preset can be overridden with custom hex colors (`customPrimaryColor`,
`customSecondaryColor`, `customTextColor`, `customSurfaceColor`). When a custom
field is non-empty, it takes precedence over the selected preset token while
retaining the preset's spring physics and font pairing.

---

## 2. Selectable Layout Templates

| Template ID | Best For | Caption Style | Overlay & Camera Treatment |
| :--- | :--- | :--- | :--- |
| `clean-modern` | Everyday talking-head + tips (iPhone clean look) | Centered pill highlight on active word, subtle drop shadow | Subtle `1.0 -> 1.06` punch-in cuts, sleek frosted-glass `CalloutCard`, top pill `HookBanner` |
| `pop-kinetic` | High-energy hooks, listicles, viral reels | Bold uppercase, thick dark outline + hard offset shadow, active word scales up `1.14x` | Stronger `1.0 -> 1.09` punch-in cuts, vibrant gradient accent cards, frequent pop/whoosh SFX |
| `split-broll` | Product demos, tutorials, storytelling with B-roll | Clean bottom pill captions positioned safely below B-roll frame | Rounded-corner B-roll cutaway frame in upper 55% of canvas (or full cutaway) while keeping talking-head audio live |
| `editorial-frame` | Authority content, essays, premium brand clips | Clean sentence-case highlight with soft glow, understated scale | Subtle `@remotion/effects` `vignette()` + gentle `colorCorrection()`, minimal lower-third cards, gentle `1.0 -> 1.04` drift |
| `case-dossier` | Mystery, true-crime, unsolved cases, documentary investigations | Documentary highlight pill in crimson/amber with bold numbers & dates | 2.5D Evidence Board (red yarn), Redacted Document Un-Redact, Dark Radar Map & Chronology Timeline (`templates/prism-casefile/`) |

---

## 3. 9:16 Social Safe Zones (`1080 x 1920`)

Keep all text, captions, and callouts inside the safe region so TikTok, Instagram
Reels, and YouTube Shorts chrome never covers them:

- **Top margin:** `>= 180px` (clears status bar, "Following / For You" tabs)
- **Bottom margin:** `>= 340px` (clears caption description, audio marquee, progress scrubber)
- **Right margin:** `>= 140px` (clears Like / Comment / Share / Profile icons)
- **Left margin:** `>= 64px`
- **Recommended caption vertical center:** `bottom: 380px` to `460px` (`maxWidth: 860px`)
- **Recommended HookBanner position:** `top: 210px` to `260px`
- **Recommended CalloutCard position:** `top: 260px` to `520px` (above subject's eye line or upper chest when framing permits)

---

## 4. Ready-to-Use `src/theme.ts` (Zod Schema + Resolver)

Drop this module into the Remotion project and connect `prismCutPropsSchema` to
`<Composition schema={prismCutPropsSchema} defaultProps={...} />` so the user can
change themes, templates, and custom colors live in Remotion Studio:

```ts
import { z } from "zod";

export const themePresetIds = [
  "citrus-pulse",
  "emerald-bounce",
  "cobalt-spark",
  "crimson-noir",
  "noir-dossier",
  "violet-neon",
  "monochrome-clean",
] as const;

export const layoutTemplateIds = [
  "clean-modern",
  "pop-kinetic",
  "split-broll",
  "editorial-frame",
  "case-dossier",
] as const;

export const prismCutPropsSchema = z.object({
  themePreset: z.enum(themePresetIds).default("citrus-pulse"),
  layoutTemplate: z.enum(layoutTemplateIds).default("clean-modern"),
  customPrimaryColor: z.string().default(""),
  customSecondaryColor: z.string().default(""),
  customTextColor: z.string().default(""),
  customSurfaceColor: z.string().default(""),
  hookTitle: z.string().default(""),
  showProgressBar: z.boolean().default(true),
  punchZoomIntensity: z.number().min(0).max(0.15).step(0.01).default(0.06),
  sfxVolume: z.number().min(0).max(1).step(0.05).default(0.28),
  bgmVolume: z.number().min(0).max(0.5).step(0.02).default(0.1),
});

export type PrismCutProps = z.infer<typeof prismCutPropsSchema>;

export type ThemeTokens = {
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
};

const PRESETS: Record<(typeof themePresetIds)[number], ThemeTokens> = {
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
    fontFamily: "Plus Jakarta Sans, sans-serif",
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
    fontFamily: "Outfit, sans-serif",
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
    fontFamily: "Space Grotesk, sans-serif",
  },
  "crimson-noir": {
    primary: "#E11D48",
    secondary: "#FB7185",
    text: "#FFF1F2",
    activeText: "#FFFFFF",
    surface: "rgba(15, 10, 14, 0.86)",
    border: "rgba(251, 113, 133, 0.45)",
    glow: "rgba(225, 29, 72, 0.50)",
    damping: 20,
    stiffness: 170,
    fontFamily: "Montserrat, sans-serif",
  },
  "noir-dossier": {
    primary: "#DC2626",
    secondary: "#F59E0B",
    text: "#F8F3E8",
    activeText: "#FFFFFF",
    surface: "rgba(9, 11, 16, 0.90)",
    border: "rgba(245, 158, 11, 0.40)",
    glow: "rgba(220, 38, 38, 0.52)",
    damping: 18,
    stiffness: 145,
    fontFamily: "Georgia, serif",
  },
  "violet-neon": {
    primary: "#7C3AED",
    secondary: "#EC4899",
    text: "#FFFFFF",
    activeText: "#FFFFFF",
    surface: "rgba(18, 12, 32, 0.82)",
    border: "rgba(236, 72, 153, 0.45)",
    glow: "rgba(124, 58, 237, 0.50)",
    damping: 12,
    stiffness: 210,
    fontFamily: "Sora, sans-serif",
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
    fontFamily: "Inter, sans-serif",
  },
};

export function resolveTheme(props: PrismCutProps): ThemeTokens {
  const base = PRESETS[props.themePreset];
  const primary = props.customPrimaryColor.trim() || base.primary;
  const secondary = props.customSecondaryColor.trim() || base.secondary;
  const text = props.customTextColor.trim() || base.text;
  const surface = props.customSurfaceColor.trim() || base.surface;

  return {
    ...base,
    primary,
    secondary,
    text,
    surface,
  };
}
```
