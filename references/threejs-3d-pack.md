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

> **Golden Podcast Rule:** Never run a heavy full-screen Three.js scene across
> an entire 60-second podcast clip. Mount `<ThreeCanvas>` **only inside short
> 3–5 second `<Sequence>` climax beats** (big stats, evidence reveals, or
> closing Brand Kit sting) so render times stay fast and speakers' facial
> reactions stay front and center.

---

## Mandatory Remotion + Three.js Rules (Per `remotion-markup/3d.md`)

1. Always wrap 3D scenes in `<ThreeCanvas width={width} height={height}>` from `@remotion/three` with proper lights (`<ambientLight>` + `<directionalLight>` + `<pointLight>`).
2. **NEVER use `useFrame()` from `@react-three/fiber`** — it causes frame flickering during parallel headless rendering. Drive **100% of rotation, position, scale, and camera motion from `useCurrentFrame()` + `interpolate()` + `Easing.spring()`**.
3. Any `<Sequence>` nested inside `<ThreeCanvas>` MUST set `layout="none"`.

---

## 4 Signature 3D Podcast & Creator Patterns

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
