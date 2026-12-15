# Prism Cut — Remotion 4 Component & SFX Patterns

All blueprints below follow `remotion-markup` & `remotion-interactivity` rules:
- `useCurrentFrame()` stays isolated inside leaf components (never at the root composition).
- Media uses `<Video>` and `<Audio>` from `@remotion/media`.
- Animations use inline `interpolate()` + `Easing.spring()` / `Easing.bezier()` with CSS `scale`, `translate`, `rotate` shorthands.
- Wrap editable UI layers in `<Interactive.Div>` when Studio drag/style editing is desired.

---

## 1. Hybrid Timeline Architecture

```tsx
import { Video, Audio } from "@remotion/media";
import { TransitionSeries } from "@remotion/transitions";
import { AbsoluteFill, Sequence, staticFile, useVideoConfig } from "remotion";
import { PrismCutProps, resolveTheme } from "./theme";

// Keep speech video + captions inside the same TransitionSeries.Sequence so
// trimming or reordering a cut keeps captions locked to speech.
// Place HookBanner, CalloutCards, BrollCutaways, ProgressBar, SFX, and BGM
// in sibling Sequence layers scoped to the full composition clock.
```

### Punch-In Zoom Pattern (Per Cut)
Inside a shot wrapper, alternate subtle static or ease-in punch-in zoom on emphasis
cuts (`punchZoom` from `detect_cuts.py`) using CSS `scale`:

```tsx
<Video
  name="Talking head"
  src={staticFile("raw.mp4")}
  style={{
    width: "100%",
    height: "100%",
    objectFit: "cover",
    scale: segment.punchZoom ? String(1 + punchZoomIntensity) : "1",
  }}
/>
```

---

## 2. `PrismCaptions` (Word-Level Highlighting)

Group words into compact 2–4 word pages using `createTikTokStyleCaptions` from
`@remotion/captions` (see `remotion-captions/display-captions.md`). Style varies
automatically by `layoutTemplate`:

- **`clean-modern` / `split-broll`**: Active word gets a solid `theme.primary`
  pill (`borderRadius: 14`, `padding: "4px 14px"`, `color: theme.activeText`),
  inactive words stay `theme.text` with clean drop shadow (`0 4px 16px rgba(0,0,0,0.65)`).
- **`pop-kinetic`**: Uppercase bold text with heavy dark text-stroke/outline,
  active word pops to `scale: "1.12"` and uses `linear-gradient(180deg, theme.secondary, theme.primary)` text fill or vibrant pill.
- **`editorial-frame`**: Sentence-case clean weight (`700`), active word colored
  `theme.secondary` with subtle `textShadow: 0 0 20px ${theme.glow}`.

Keep the caption container inside the 9:16 safe zone:
```tsx
style={{
  position: "absolute",
  left: 64,
  right: 140,
  bottom: 400,
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "center",
  gap: 10,
  fontFamily: theme.fontFamily,
}}
```

---

## 3. `HookBanner` (Opening 0–2.5s Attention Hook)

Render inside `<Sequence name="Hook Banner" from={0} durationInFrames={Math.round(2.5 * fps)}>`:

```tsx
import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { ThemeTokens } from "./theme";

export const HookBanner: React.FC<{ text: string; theme: ThemeTokens }> = ({
  text,
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  return (
    <Interactive.Div
      name="Hook Banner"
      style={{
        position: "absolute",
        top: 220,
        left: 72,
        right: 140,
        display: "flex",
        justifyContent: "center",
        opacity: interpolate(
          frame,
          [0, 6, durationInFrames - 8, durationInFrames],
          [0, 1, 1, 0],
          { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
        ),
        scale: interpolate(frame, [0, Math.round(0.45 * fps)], [0.75, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.spring({ damping: theme.damping, stiffness: theme.stiffness }),
          output: "perceptual-scale",
        }),
      }}
    >
      <div
        style={{
          background: theme.surface,
          border: `2px solid ${theme.border}`,
          borderRadius: 24,
          padding: "18px 30px",
          color: theme.text,
          fontFamily: theme.fontFamily,
          fontSize: 44,
          fontWeight: 800,
          textAlign: "center",
          boxShadow: `0 16px 40px ${theme.glow}`,
        }}
      >
        {text}
      </div>
    </Interactive.Div>
  );
};
```

---

## 4. `CalloutCard` (Floating Key-Point / Stat Badge)

Attach to emphasis beats (2–3 seconds each) paired with a `pop.wav` or `ding.wav`
SFX in the same `<Sequence>`:
- Shows an accent pill eyebrow (e.g., `"STEP 01"`, `"+340%"`, `"PRO TIP"`) in `theme.primary`
- Shows concise 2–6 word headline in `theme.text`
- Uses `translate` slide-up (`"0px 28px"` -> `"0px 0px"`) + spring `scale` (`0.88` -> `1`)

---

## 5. `BrollCutaway` (Voice-Preserving Visual Cutaway)

For `split-broll` or hybrid cutaway moments:
- Place `<BrollCutaway>` on a layer **above** the talking-head `<TransitionSeries>` so the speaking audio never cuts out.
- Mute the B-roll clip (`muted`) unless its ambient sound is intentionally mixed low.
- Frame it cleanly in the upper safe area (`top: 210, left: 64, right: 64, height: 820, borderRadius: 32, border: 3px solid ${theme.border}, overflow: "hidden"`) with a quick spring pop-in + `whoosh.wav` cue.

---

## 6. `ProgressBar` (Persistent Accent Bar)

Mount at the top safe edge (`top: 0` or `bottom: 0`, height `8px`, background
`linear-gradient(90deg, theme.primary, theme.secondary)`), driving width cleanly
with `interpolate(frame, [0, durationInFrames], [0, 100])` inside its own leaf
component.

---

## 7. SFX Cue Map & Audio Mix Levels

| Visual Event | Offline Generated (`public/sfx/`) | Online Remotion SFX (`remotion.media`) | Recommended Volume |
| :--- | :--- | :--- | :--- |
| Opening `HookBanner` entrance | `whoosh.wav` | `https://remotion.media/whoosh.wav` | `0.30` |
| `CalloutCard` / Stat pop-in | `pop.wav` or `bloop.wav` | `https://remotion.media/switch.wav` | `0.26` |
| Key takeaway / number hit | `ding.wav` | `https://remotion.media/ding.wav` | `0.24` |
| B-roll cutaway transition | `whoosh.wav` | `https://remotion.media/whip.wav` | `0.28` |
| Subtle UI / bullet tick | `click.wav` | `https://remotion.media/mouse-click.wav` | `0.22` |
| Background music (optional) | `public/audio/bgm-bed.wav` from `mix_bgm.py` | — | `1.0`, played once (pre-leveled, pre-ducked, exact length; never `loop`) |

> **Audio Tail Rule**: Never shorten an SFX `<Sequence>` shorter than the natural
> WAV duration (typically 0.25s–0.6s) or it will click/truncate abruptly. Put
> overlapping SFX tails on separate sibling `<Sequence>` nodes.
