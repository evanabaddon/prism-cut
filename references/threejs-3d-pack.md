# Prism Cut — 3D Motion & Podcast Depth Pack (`Three.js` + CSS 3D)

Add studio-grade 3D motion graphics to talking-head explainers, SaaS promos,
and **podcast clips** without slowing down everyday edits or covering speakers'
faces.

---

## Choosing the Right 3D Tier

| Tier | Engine | Install Needed | Render Speed | Best For |
| :--- | :--- | :--- | :--- | :--- |
| **`3d-lite`** *(Default for podcasts)* | CSS 3D Perspective (`perspective` + `rotateX/Y` + specular sweep) | None | **Same as 2D (Fast)** | 3D tilted glass quote/stat cards, floating evidence screenshots, podcast hook slates |
| **`3d-webgl`** *(True 3D Hero Beats)* | `@remotion/three` + `three` + `@react-three/fiber` | `npx remotion add @remotion/three` + `npm i three @types/three @react-three/fiber` | 2–4× slower (WebGL) | 3–5s climax inserts: `BarChart3D`, `PhoneMockup3D`, `LogoMedallion3D`, 3D metallic props |

> **Golden Podcast Rule (Zero Face Obstruction):** Never slap a 3D card on top
> of a speaker's face! Always wrap the talking-head video in **`Hybrid3DStage`**
> (Pattern 0 below): when a 3–5s 3D insert enters, the video smoothly **shrinks
> and docks into a 3D-tilted rounded floating monitor container in the lower
> half** (revealing a glowing dark studio dot-grid backdrop) while the Three.js
> 3D Data / Chart / Phone card floats cleanly above it. When the 3D beat ends,
> the video expands smoothly back to full-bleed!

---

## Mandatory Remotion + Three.js Rules (Per `remotion-markup/3d.md`)

1. Always wrap 3D scenes in `<ThreeCanvas width={width} height={height}>` from `@remotion/three` with proper lights (`<ambientLight>` + `<directionalLight>` + `<pointLight>`).
2. **NEVER use `useFrame()` from `@react-three/fiber`** — it causes frame flickering during parallel headless rendering. Drive **100% of rotation, position, scale, and camera motion from `useCurrentFrame()` + `interpolate()` + `Easing.spring()`**.
3. Any `<Sequence>` nested inside `<ThreeCanvas>` MUST set `layout="none"`.
4. **Word-Anchor Every 3D Beat (`scripts/sync_timeline.py`)**: NEVER hardcode guessed `dockStartFrame` / `dockEndFrame` values! Always generate `src/data/timeline-synced.json` using `sync_timeline.py --anchor "chart_id:spoken phrase:4.5"` so `Hybrid3DStage` and `BarChart3D` / `Card3DTilt` enter on the **exact edited frame** the speaker says the matching phrase (even after silence jump cuts!).
5. Use **`<OffthreadVideo>`** inside `Hybrid3DStage` on 30fps CFR clips (`smart_crop.py`) to eliminate HTML5 `<Video>` parallel-tab seeking drift.

---

## 10 Dynamic Topic-Matched Three.js 3D Visual Variants (`scripts/scaffold_3d_pack.py`)

> **Anti-Repetition Podcast Rule:** Don't put a `bar-chart` on every podcast clip! Run `python "<SKILL_DIR>/scripts/scaffold_3d_pack.py" "remotion-project/src"` once, then render `<Prism3DVisual kind="..." />` matching each clip's actual topic (never repeat the same `kind` twice across consecutive clips in a batch!):

| `kind` | Best Podcast / Explainer Topic | Visual Description |
| :--- | :--- | :--- |
| `bar-chart` | Growth stats, comparisons | Rising beveled metallic 3D columns with glowing top caps |
| `donut-gauge` | Percentages & ratios (`>80%`, `90%`) | Sweeping 3D metallic ring arc + pulsing faceted crystal core + ticks |
| `globe-pins` | Global news, travel, geopolitics, countries | Rotating obsidian+wireframe Earth + orbital rings + pulsing beacon pins |
| `comparison-scale` | Debates, myths vs facts, pros/cons, politics | Animated 3D metallic balance scale tipping toward the winning side |
| `timeline-path` | Journeys, 4-month progress, step frameworks | Sweeping glowing milestone rail lighting up 3D crystal pillars sequentially |
| `anatomy-capsule` | Health, supplements (Vit D3), habits, biology | Glossy dual-tone 3D capsule + orbiting glowing molecular ring & spheres |
| `money-stack` | Finance, budgets (`Rp 200 Jt`), investing | Ascending metallic gold coin towers + spinning hero coin |
| `social-feed` | Netizen debates, viral comments, social media | Orbiting curved 3D glass notification/chat cards with glowing badges |
| `brain-nodes` | Psychology, mindset, AI, focus, mental health | Glowing 3D neural constellation network with pulsing synaptic nodes |
| `phone-mockup` | Apps, SaaS, UI demos, screen proof | Sleek metallic 3D smartphone frame with floating glass UI layers |

```tsx
import { Prism3DVisual } from "./prism3d/Prism3DVisuals";

// Example: Health / Vitamin D3 clip (>80% deficiency) — 3 lines, 0 Three.js boilerplate!
<Prism3DVisual
  kind="anatomy-capsule" // or "donut-gauge" with value={0.82}
  primaryColor={theme.primary}
  secondaryColor={theme.secondary}
  width={540}
  height={360}
/>
```

---

## 5 Signature 3D Podcast & Creator Patterns

### Pattern 0 (Recommended Default): `Hybrid3DStage` (3D Video Shrink-to-Dock + Top 3D Stage)

Eliminates face occlusion completely while creating a signature *hybrid 2D/3D*
studio look. Pass `dockWindows` (array of `[startFrame, endFrame]` ranges where
a 3D card is active); the talking-head video automatically shrinks into a
3D-tilted rounded glass-bordered container below with `objectPosition: "50% 16%"`
(face-safe framing) and expands back to full-screen afterward:

```tsx
import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { ThemeTokens } from "./theme";

export const Hybrid3DStage: React.FC<{
  dockStartFrame: number;
  dockEndFrame: number;
  theme: ThemeTokens;
  faceFocusY?: string; // e.g. "16%" so speaker face stays centered when docked
  children: React.ReactNode; // your <Video> or <OffthreadVideo>
}> = ({ dockStartFrame, dockEndFrame, theme, faceFocusY = "18%", children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const trans = Math.round(0.45 * fps);

  // 0 = full-screen talking head, 1 = docked inside 3D floating lower monitor
  const dock = interpolate(
    frame,
    [dockStartFrame - trans, dockStartFrame, dockEndFrame, dockEndFrame + trans],
    [0, 1, 1, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.22, 1, 0.36, 1),
    }
  );

  // Subtle breathing 3D tilt while docked
  const tiltY = dock * interpolate(frame, [dockStartFrame, dockEndFrame], [5, -5], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const tiltX = dock * 5;

  return (
    <AbsoluteFill style={{ backgroundColor: "#07070C", overflow: "hidden" }}>
      {/* Ambient dark studio dot-grid + theme glow revealed behind docked 3D cards */}
      <AbsoluteFill
        style={{
          opacity: dock,
          backgroundImage: `radial-gradient(rgba(255,255,255,0.12) 1.5px, transparent 1.5px)`,
          backgroundSize: "28px 28px",
        }}
      />
      <AbsoluteFill
        style={{
          opacity: dock * 0.85,
          background: `radial-gradient(ellipse 90% 45% at 50% 24%, ${theme.glow}, transparent 70%), radial-gradient(ellipse 80% 45% at 50% 80%, ${theme.glow}, transparent 75%)`,
        }}
      />

      {/* 3D Perspective Container wrapping the live video */}
      <div
        style={{
          position: "absolute",
          top: `${interpolate(dock, [0, 1], [0, 48.5])}%`,
          left: `${interpolate(dock, [0, 1], [0, 5.2])}%`,
          width: `${interpolate(dock, [0, 1], [100, 89.6])}%`,
          height: `${interpolate(dock, [0, 1], [100, 34.5])}%`,
          perspective: 1200,
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            borderRadius: interpolate(dock, [0, 1], [0, 28]),
            overflow: "hidden",
            transform: `rotateX(${tiltX}deg) rotateY(${tiltY}deg)`,
            border: dock > 0.05 ? `2.5px solid ${theme.border}` : "0px solid transparent",
            boxShadow:
              dock > 0.05
                ? `0 28px 64px rgba(0,0,0,0.75), 0 0 36px ${theme.glow}`
                : "none",
            position: "relative",
          }}
        >
          {/* Face-safe wrapper: keeps speaker head & eyes centered in the docked card */}
          <div
            style={{
              width: "100%",
              height: "100%",
              ["--face-pos" as string]: `50% ${faceFocusY}`,
            }}
          >
            {children}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
```

> **Tip:** On the inner `<Video>` / `<OffthreadVideo>` inside `Hybrid3DStage`, set
> `style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 18%" }}`
> so when the container shrinks into a wide rounded 3D card (`89.6% x 34.5%`),
> the speaker's face & upper shoulders stay dead-center inside the frame!
> Keep the docked container **clean**—do **NOT** add technical meta-labels like
> `"SPEAKER CAM"`, `"3D DATA BREAKDOWN"`, or `"THREE.JS STAGE"` on real user
> videos; only label actual content (e.g., the topic/metric being discussed).

---

### Pattern 1: `Card3DTilt` (`3d-lite` — Tactile 3D Glass Stat / Quote Card)

Drops into a 2-speaker podcast split or solo talking-head clip with zero extra
packages and zero render slowdown. Tilts smoothly in 3D space with a sweeping
glass highlight:

```tsx
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { ThemeTokens } from "./theme";

export const Card3DTilt: React.FC<{
  eyebrow: string;
  metric: string;
  caption: string;
  theme: ThemeTokens;
}> = ({ eyebrow, metric, caption, theme }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const enter = interpolate(frame, [0, Math.round(0.55 * fps)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.spring({ damping: theme.damping, stiffness: theme.stiffness }),
  });

  const rotY = interpolate(frame, [0, durationInFrames], [-14, 10], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const rotX = interpolate(enter, [0, 1], [22, 4]);
  const shineX = interpolate(frame, [6, Math.round(1.6 * fps)], [-120, 220], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        bottom: 96,
        left: 40,
        right: 40,
        perspective: 1100,
        opacity: interpolate(
          frame,
          [0, 6, durationInFrames - 8, durationInFrames],
          [0, 1, 1, 0],
          { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
        ),
      }}
    >
      <div
        style={{
          position: "relative",
          overflow: "hidden",
          transform: `rotateX(${rotX}deg) rotateY(${rotY}deg) scale(${0.86 + 0.14 * enter})`,
          transformStyle: "preserve-3d",
          background: theme.surface,
          border: `2px solid ${theme.border}`,
          borderRadius: 24,
          padding: "20px 26px",
          boxShadow: `0 26px 60px rgba(0,0,0,0.65), 0 0 36px ${theme.glow}`,
          fontFamily: theme.fontFamily,
        }}
      >
        {/* Specular glass light sweep */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `linear-gradient(115deg, transparent ${shineX - 30}%, rgba(255,255,255,0.22) ${shineX}%, transparent ${shineX + 30}%)`,
            pointerEvents: "none",
          }}
        />
        <div
          style={{
            display: "inline-block",
            background: `linear-gradient(90deg, ${theme.primary}, ${theme.secondary})`,
            color: theme.activeText,
            fontSize: 15,
            fontWeight: 900,
            padding: "4px 12px",
            borderRadius: 999,
            letterSpacing: "0.08em",
            marginBottom: 8,
          }}
        >
          {eyebrow}
        </div>
        <div style={{ color: theme.text, fontSize: 44, fontWeight: 900, lineHeight: 1.05 }}>
          {metric}
        </div>
        <div style={{ color: "rgba(255,255,255,0.82)", fontSize: 20, fontWeight: 600, marginTop: 6 }}>
          {caption}
        </div>
      </div>
    </div>
  );
};
```

---

### Pattern 2: `BarChart3D` (`3d-webgl` — True Three.js Climax Stat Insert)

Mount inside a **3–4 second `<Sequence>`** when the speaker cites growth,
revenue, speedups, or comparison metrics. Bars extrude upward with metallic
theme-colored reflections while the camera orbits smoothly:

```tsx
import { ThreeCanvas } from "@remotion/three";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { ThemeTokens } from "./theme";

export const BarChart3D: React.FC<{
  values: number[]; // normalized 0.2..1.0 e.g. [0.25, 0.5, 0.72, 1.0]
  theme: ThemeTokens;
}> = ({ values, theme }) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();

  const orbitY = interpolate(frame, [0, durationInFrames], [-0.42, 0.32], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <ThreeCanvas
      width={width}
      height={Math.round(height * 0.42)}
      camera={{ position: [0, 1.8, 5.2], fov: 38 }}
      style={{ position: "absolute", top: 140, left: 0 }}
    >
      <ambientLight intensity={0.6} />
      <directionalLight position={[4, 6, 5]} intensity={1.4} color="#ffffff" />
      <pointLight position={[-4, 2, 3]} intensity={2.2} color={theme.primary} />

      <group rotation={[0.14, orbitY, 0]} position={[0, -0.9, 0]}>
        {values.map((val, i) => {
          const delay = i * 4;
          const h = interpolate(
            frame,
            [delay, delay + Math.round(0.6 * fps)],
            [0.05, val * 2.4],
            {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.spring({ damping: theme.damping, stiffness: theme.stiffness }),
            }
          );
          const x = (i - (values.length - 1) / 2) * 0.95;
          const isPeak = i === values.length - 1;
          return (
            <mesh key={i} position={[x, h / 2, 0]}>
              <boxGeometry args={[0.58, h, 0.58]} />
              <meshStandardMaterial
                color={isPeak ? theme.secondary : theme.primary}
                emissive={isPeak ? theme.primary : "#000000"}
                emissiveIntensity={isPeak ? 0.35 : 0.08}
                metalness={0.35}
                roughness={0.22}
              />
            </mesh>
          );
        })}
      </group>
    </ThreeCanvas>
  );
};
```

---

### Pattern 3: `PhoneMockup3D` (`3d-webgl` — Floating 3D Evidence / Screenshot Device)

When a podcast host references a tweet, lab result, Strava log, website, or app:
- Build a sleek rounded slab (`boxGeometry` bezel in dark anodized titanium `#18181B` + textured front plane via `useTexture(staticFile("evidence.png"))`).
- Rotate gently from `rotateY = -0.35` to `+0.22` rad driven by `useCurrentFrame()` with a soft rim `pointLight` tinted in `theme.primary`.
- Pair with `sfx/whoosh.wav` on entry and keep speaker voice audio running continuously underneath.

---

### Pattern 4: `LogoMedallion3D` (`3d-webgl` — Brand Kit 3D Closing Sting)

For the final 2.5 seconds of a clip (paired with `BrandedCtaEndCard` from
[Brand Kit Guide](./brand-kit.md)):
- Render a thin beveled cylinder (`cylinderGeometry args={[0.9, 0.9, 0.14, 48]}`) or floating prism diamond (`octahedronGeometry`) spinning cleanly `0 -> Math.PI * 2` in metallic `theme.primary` / `theme.secondary` alongside the channel's `@handle` pill and `sfx/ding.wav`.

---

## Performance & Headless Rendering Tip (Windows / Linux)

When rendering `@remotion/three` compositions via CLI, Remotion uses ANGLE/SwiftShader automatically; if a machine has a dedicated GPU, pass `--gl=angle` for 3–5× faster WebGL rendering:

```bash
npx remotion render My3DComp out/video.mp4 --gl=angle
```
