# Prism Cut — Viral Effects & Advanced Motion Components

Drop-in Remotion 4 blueprints for high-retention short-form edits. All patterns
strictly isolate `useCurrentFrame()` inside leaf components and drive motion
with inline `interpolate()` + `Easing.spring()`.

---

## 1. Text Behind Subject (`@remotion/video-matting`)

Place giant kinetic hook typography **behind the speaker's head/shoulders** while
keeping the subject crisp in front. Always follow `remotion-markup/video-matting.md`:

1. Pre-generate the transparent foreground once (never run matting during render):
   - In Remotion Studio: duplicate the `<Video>` layer, select the top copy, and run **Remove background** (or WebMCP `remove_video_background`).
   - Or via Node.js using `@remotion/video-matting` (`model: "modnet"`, `audio: "base"`), saving `public/base.webm` and `public/fg.webm`.
2. Stack back-to-front inside the **same timing boundary** (`<Sequence>` or `<TransitionSeries.Sequence>`) so base and foreground stay frame-locked:

```tsx
import { Video } from "@remotion/media";
import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { ThemeTokens } from "./theme";

const BehindTitle: React.FC<{ text: string; theme: ThemeTokens }> = ({
  text,
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <Interactive.Div
      name="Behind Subject Title"
      style={{
        position: "absolute",
        top: 290,
        left: 0,
        right: 0,
        textAlign: "center",
        fontFamily: theme.fontFamily,
        fontSize: 168,
        fontWeight: 900,
        lineHeight: 0.92,
        letterSpacing: "-0.04em",
        color: theme.primary,
        textShadow: `0 16px 48px ${theme.glow}`,
        scale: interpolate(frame, [0, Math.round(0.45 * fps)], [0.82, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.spring({ damping: theme.damping, stiffness: theme.stiffness }),
          output: "perceptual-scale",
        }),
        translate: interpolate(
          frame,
          [0, Math.round(0.45 * fps)],
          ["0px 80px", "0px 0px"],
          {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.spring({ damping: theme.damping, stiffness: theme.stiffness }),
          }
        ),
      }}
    >
      {text}
    </Interactive.Div>
  );
};

export const TextBehindSubjectShot: React.FC<{
  title: string;
  theme: ThemeTokens;
}> = ({ title, theme }) => (
  <AbsoluteFill>
    {/* 1. Back: original video (keeps voice audio) */}
    <Video
      name="Base Footage"
      src={staticFile("base.webm")}
      style={{ width: "100%", height: "100%", objectFit: "cover" }}
    />
    {/* 2. Middle: giant kinetic text behind the speaker */}
    <BehindTitle text={title} theme={theme} />
    {/* 3. Front: alpha-transparent foreground (muted so audio plays once) */}
    <Video
      name="Subject Foreground"
      src={staticFile("fg.webm")}
      muted
      style={{ width: "100%", height: "100%", objectFit: "cover" }}
    />
  </AbsoluteFill>
);
```

---

## 2. `CounterStat` (Animated Number Pop-Up)

Ideal for stats, metrics, prices, or growth milestones (`0 → 340%`, `0 → 10,000+`).
Pair with `ding.wav` at the frame the counter reaches its target value:

```tsx
import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { ThemeTokens } from "./theme";

export const CounterStat: React.FC<{
  target: number;
  prefix?: string;
  suffix?: string;
  label: string;
  theme: ThemeTokens;
}> = ({ target, prefix = "", suffix = "", label, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const value = Math.round(
    interpolate(frame, [0, Math.round(0.9 * fps)], [0, target], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.16, 1, 0.3, 1),
    })
  );

  return (
    <Interactive.Div
      name="Counter Stat"
      style={{
        position: "absolute",
        top: 230,
        left: 64,
        right: 140,
        background: theme.surface,
        border: `2px solid ${theme.border}`,
        borderRadius: 24,
        padding: "20px 28px",
        boxShadow: `0 18px 44px ${theme.glow}`,
        scale: interpolate(frame, [0, Math.round(0.35 * fps)], [0.85, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.spring({ damping: theme.damping, stiffness: theme.stiffness }),
          output: "perceptual-scale",
        }),
      }}
    >
      <div
        style={{
          fontFamily: theme.fontFamily,
          fontSize: 64,
          fontWeight: 900,
          color: theme.secondary,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {prefix}
        {value.toLocaleString("en-US")}
        {suffix}
      </div>
      <div
        style={{
          fontFamily: theme.fontFamily,
          fontSize: 24,
          fontWeight: 600,
          color: theme.text,
          opacity: 0.85,
        }}
      >
        {label}
      </div>
    </Interactive.Div>
  );
};
```

---

## 3. `ChapterProgressBar` (Optional — Only for Multi-Step Tutorials)

> **Editorial Guardrail:** For 90% of podcast clips and talking-head reels,
> prefer a **clean 6–8px progress line with NO text** (`ProgressBar`) so the top
> stays uncluttered and never collides with TikTok/Reels status bars. Only use
> `ChapterProgressBar` when explicitly requested for structured tutorials—and
> use real viewer-facing step titles (`1. Masalah`, `2. Cara`, `3. Hasil`),
> **NEVER** internal editor/script labels like `HOOK`, `CERITA`, `3D DATA`,
> `CTA`, or `BRANDING`.

```tsx
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { ThemeTokens } from "./theme";

export type Chapter = { title: string; startFrame: number; endFrame: number };

export const ChapterProgressBar: React.FC<{
  chapters: Chapter[];
  theme: ThemeTokens;
}> = ({ chapters, theme }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  return (
    <div
      style={{
        position: "absolute",
        top: 24,
        left: 28,
        right: 28,
        display: "flex",
        gap: 8,
        fontFamily: theme.fontFamily,
      }}
    >
      {chapters.map((ch) => {
        const flexWeight = Math.max(1, ch.endFrame - ch.startFrame) / durationInFrames;
        const fillPct = interpolate(frame, [ch.startFrame, ch.endFrame], [0, 100], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        const isActive = frame >= ch.startFrame && frame < ch.endFrame;

        return (
          <div key={ch.title} style={{ flex: flexWeight, display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ height: 7, borderRadius: 999, background: "rgba(255,255,255,0.2)", overflow: "hidden" }}>
              <div
                style={{
                  width: `${fillPct}%`,
                  height: "100%",
                  background: `linear-gradient(90deg, ${theme.primary}, ${theme.secondary})`,
                }}
              />
            </div>
            <span
              style={{
                fontSize: 16,
                fontWeight: isActive ? 800 : 600,
                color: isActive ? theme.text : "rgba(255,255,255,0.58)",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {ch.title}
            </span>
          </div>
        );
      })}
    </div>
  );
};
```

---

## 4. `CtaEndCard` (Closing Follow / Subscribe / Comment Card)

Mount in the final `2.5s–3s` `<Sequence>` paired with `whoosh.wav` + `ding.wav`:
- Centered frosted card inside the safe zone (`background: theme.surface`, `border: 2px solid ${theme.border}`)
- Shows creator handle (`@evanabaddon`), short CTA headline (e.g., `"Comment 'PRISM' for the link"` or `"Follow for daily AI edits"`), and an accent pill button (`theme.primary` -> `theme.secondary`) that pulses smoothly with `Math.sin(frame * 0.25)`.
