# Prism Cut — Multi-Platform Repurpose & Bilingual Captions

Use this guide when repurposing one talking-head recording across multiple
social platforms or adding dual-language captions.

---

## 1. Multi-Platform Aspect Ratio Presets & Safe Zones

Register multiple `<Composition>` entries sharing the **same timeline component**
and cut list (`cuts.json`) so a single edit renders cleanly for every platform:

| Format ID | Platform | Resolution | Aspect | Top Safe | Bottom Safe | Left / Right Safe | Caption Font Scale |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `vertical-9x16` | TikTok, Reels, YT Shorts | `1080 x 1920` | `9:16` | `180px` | `340px` | `64px` / `140px` | `1.0x` (~54px) |
| `feed-4x5` | IG Feed, LinkedIn Video | `1080 x 1350` | `4:5` | `80px` | `160px` | `64px` / `64px` | `0.9x` (~48px) |
| `square-1x1` | IG Carousel, X/Twitter | `1080 x 1080` | `1:1` | `64px` | `120px` | `56px` / `56px` | `0.85x` (~44px) |
| `landscape-16x9` | YouTube, Web Embed | `1920 x 1080` | `16:9` | `64px` | `110px` | `120px` / `120px` | `1.0x` (~52px) |

### Responsive Safe-Zone Helper (`src/layout.ts`)

Read `width` and `height` from `useVideoConfig()` so every overlay automatically
adapts when switching compositions:

```ts
export function getSafeZone(width: number, height: number) {
  const ratio = width / height;
  if (ratio < 0.7) {
    // 9:16 vertical
    return { top: 180, bottom: 360, left: 64, right: 140, captionSize: 54, isLandscape: false };
  }
  if (ratio < 0.9) {
    // 4:5 feed
    return { top: 80, bottom: 170, left: 64, right: 64, captionSize: 48, isLandscape: false };
  }
  if (ratio <= 1.1) {
    // 1:1 square
    return { top: 64, bottom: 130, left: 56, right: 56, captionSize: 44, isLandscape: false };
  }
  // 16:9 landscape
  return { top: 64, bottom: 110, left: 140, right: 140, captionSize: 52, isLandscape: true };
}
```

### Reframing Rules Across Ratios
- **Landscape (`16:9`) B-Roll Split**: Place the B-roll card on the **right 52%** of the frame and shift talking-head slightly left (`objectPosition: "30% center"`) instead of vertical top/bottom stacking.
- **Vertical (`9:16` / `4:5`) B-Roll Split**: Place the B-roll card in the upper frame and smoothly shift the talking-head downward so the speaker's face stays unobstructed below the card.

---

## 2. Bilingual Dual-Language Captions

Ideal for Indonesian/global tech, education, and creator channels (e.g., primary
Indonesian speech + English subtitle underneath, or vice versa).

### Data Shape
Keep primary word-level `Caption[]` for dynamic active-word highlighting, and attach
a compact page-level `translation` string per 3–5 word phrase:

```ts
export type BilingualPage = {
  startMs: number;
  endMs: number;
  words: { text: string; startMs: number; endMs: number; emphasis?: boolean }[];
  secondaryLine: string; // e.g. English translation of the phrase
};
```

### Rendering Rules
1. **Primary Line (Top)**: Large, bold word-by-word highlighted text (`captionSize`, `fontWeight: 800`), accent pill or highlight on the active word.
2. **Secondary Line (Bottom)**: Placed `12px` beneath the primary line inside a clean dark translucent pill (`background: "rgba(0,0,0,0.68)"`, `padding: "6px 16px"`, `borderRadius: 12`, `fontSize: Math.round(captionSize * 0.52)`, `color: "rgba(255,255,255,0.9)"`, `fontWeight: 600`).
3. Keep both lines comfortably inside `getSafeZone(width, height).bottom` so neither line touches the platform UI.
