# Prism Cut — White-Label Brand Kit & Multi-Channel Identity

Prism Cut is **100% white-label**—it never stamps a forced "Made with Prism Cut"
watermark on your exports. Instead, creators, YouTube channels, and clipping
agencies save reusable **Brand Kit profiles** (`prism-clips/_brands/<slug>.json`)
so every rendered video, cover thumbnail, and `publish-kit.md` automatically
carries the creator's own channel identity.

---

## 1. Multi-Channel / Multi-Client Storage Layout

Store personal or client brand profiles outside the skill repo (so updating
`prism-cut` never overwrites your brand settings or commits private logos):

```text
prism-clips/
├── _brands/
│   ├── main-channel.json        # Your primary YouTube/TikTok channel
│   ├── podcast-clipper.json     # Your podcast clipping channel
│   ├── client-acme.json         # Agency client brand kit
│   └── logos/
│       └── main-channel.png     # Transparent PNG/SVG logos
└── <content-slug>/
    └── ...
```

Create or list profiles anytime with `scripts/init_brand.py`:

```bash
python "<SKILL_DIR>/scripts/init_brand.py" \
  --slug podcast-clipper \
  --channel-name "Klip Podcast ID" \
  --handle "@klippodcastid" \
  --platform youtube \
  --theme citrus-pulse \
  --template clean-modern \
  --watermark-mode handle \
  --watermark-pos top-right \
  --source-credit \
  --cta-text "Subscribe @klippodcastid untuk klip podcast terbaik!" \
  --default-hashtags "#podcastindonesia,#shorts,#reels"
```

---

## 2. Live-Editable Brand Props (Zod Schema Extension)

Merge `brandPropsSchema` into your composition's Zod `defaultProps` so the user
can toggle watermark, logo, handle, or source attribution live in Remotion Studio:

```ts
import { z } from "zod";

export const brandPropsSchema = z.object({
  channelName: z.string().default(""),
  channelHandle: z.string().default(""),
  logoFile: z.string().default(""), // relative to public/ e.g. "brand/logo.png"
  watermarkMode: z.enum(["handle", "logo", "both", "none"]).default("handle"),
  watermarkPosition: z.enum(["top-left", "top-right", "bottom-left"]).default("top-right"),
  watermarkOpacity: z.number().min(0).max(1).step(0.05).default(0.78),
  showSourceCredit: z.boolean().default(true),
  sourceCreditText: z.string().default(""), // auto-filled from episode.meta.json uploader
  ctaText: z.string().default(""),
});
```

---

## 3. Remotion 4 Brand Overlay Blueprints

### A. `BrandWatermark` (Safe-Zone Aware Logo / `@handle` Pill)

Keep watermark subtle (`opacity: 0.70–0.82`) and strictly inside safe margins
(never place at `bottom-right` on 9:16 where TikTok/Reels action icons sit):

```tsx
import { Img, staticFile } from "remotion";
import type { ThemeTokens } from "./theme";

export const BrandWatermark: React.FC<{
  handle: string;
  logoFile?: string;
  mode: "handle" | "logo" | "both" | "none";
  position: "top-left" | "top-right" | "bottom-left";
  opacity: number;
  theme: ThemeTokens;
}> = ({ handle, logoFile, mode, position, opacity, theme }) => {
  if (mode === "none" || (!handle && !logoFile)) return null;

  const posStyle =
    position === "top-left"
      ? { top: 32, left: 28 }
      : position === "top-right"
        ? { top: 32, right: 28 }
        : { bottom: 350, left: 28 }; // clears 9:16 bottom caption UI

  return (
    <div
      style={{
        position: "absolute",
        ...posStyle,
        opacity,
        display: "flex",
        alignItems: "center",
        gap: 8,
        background: "rgba(9, 9, 11, 0.58)",
        border: `1.5px solid ${theme.border}`,
        borderRadius: 999,
        padding: "6px 14px",
        fontFamily: theme.fontFamily,
      }}
    >
      {(mode === "logo" || mode === "both") && logoFile ? (
        <Img
          src={staticFile(logoFile)}
          style={{ width: 24, height: 24, objectFit: "contain", borderRadius: 6 }}
        />
      ) : null}
      {(mode === "handle" || mode === "both") && handle ? (
        <span style={{ color: theme.text, fontSize: 17, fontWeight: 800 }}>
          {handle}
        </span>
      ) : null}
    </div>
  );
};
```

### B. `SourceCreditBadge` (Ethical Clipper Attribution)

In **Workflow B (Long-Form / Podcast Clipper)**, automatically populate
`sourceCreditText` from `episode.meta.json`'s `uploader` field (e.g.,
`"Source: Tirta PengPengPeng"`). Display as a clean, non-intrusive top-left
(or opposite-corner from `BrandWatermark`) pill so viewers immediately see
who created the original episode.

### C. `BrandedCtaEndCard` & `PrismCover` Branding

- **Closing CTA (`last 3s`)**: Display channel logo (if provided), `@handle`, and `cta.defaultText` inside a spring-animated frosted card styled with `theme.primary` & `theme.secondary`.
- **Cover Thumbnail (`PrismCover`)**: Place `@handle` / channel name cleanly in the top pill or bottom footer so every Short/Reel thumbnail on a channel grid shares a cohesive visual identity.
- **`publish-kit.md` Integration**: Automatically append `cta.defaultHashtags`, `identity.handle`, and `identity.bioLink` to every generated clip's posting copy.
