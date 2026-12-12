import React, { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  AtmosphericSkyDome,
  AtmosphericWeather,
  LIGHTING_PRESETS,
} from "./DioramaAtmosphere";
import { DioramaFigure } from "./DioramaFigures";
import { DioramaStage } from "./DioramaStages";
import type { CameraRigId, DioramaScenePlan, DioramaVideoPlan, StoryWord } from "./types";

function getCameraTransform(
  rig: CameraRigId,
  progress: number
): { pos: [number, number, number]; rot: [number, number, number] } {
  const ease = Easing.bezier(0.37, 0, 0.63, 1)(progress);
  switch (rig) {
    case "wide-diorama":
      return {
        pos: [interpolate(ease, [0, 1], [-0.45, 0.45]), 1.38, interpolate(ease, [0, 1], [6.6, 5.95])],
        rot: [-0.06, interpolate(ease, [0, 1], [-0.06, 0.06]), 0],
      };
    case "medium-hero":
      return {
        pos: [interpolate(ease, [0, 1], [0.22, -0.22]), 1.28, interpolate(ease, [0, 1], [4.95, 4.45])],
        rot: [-0.03, interpolate(ease, [0, 1], [0.04, -0.04]), 0],
      };
    case "two-shot":
      return {
        pos: [interpolate(ease, [0, 1], [-0.35, 0.35]), 1.32, interpolate(ease, [0, 1], [5.85, 5.35])],
        rot: [-0.04, interpolate(ease, [0, 1], [-0.05, 0.05]), 0],
      };
    case "over-shoulder":
      return {
        pos: [interpolate(ease, [0, 1], [-0.55, -0.2]), 1.35, interpolate(ease, [0, 1], [5.25, 4.75])],
        rot: [-0.04, interpolate(ease, [0, 1], [-0.08, -0.02]), 0],
      };
    case "slow-orbit-rise":
      return {
        pos: [
          interpolate(ease, [0, 1], [-0.5, 0.5]),
          interpolate(ease, [0, 1], [1.22, 1.52]),
          interpolate(ease, [0, 1], [6.1, 5.4]),
        ],
        rot: [interpolate(ease, [0, 1], [-0.02, -0.07]), interpolate(ease, [0, 1], [-0.08, 0.08]), 0],
      };
  }
}

const DioramaSceneShot: React.FC<{ scene: DioramaScenePlan }> = ({ scene }) => {
  const localFrame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  const progress = Math.min(1, localFrame / Math.max(1, scene.durationInFrames));
  const palette = LIGHTING_PRESETS[scene.lighting];
  const cam = getCameraTransform(scene.camera, progress);

  // Subtle cross-fade dip on scene entry & exit for organic cinema pacing
  const fadeIn = interpolate(localFrame, [0, 10], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const fadeOut = interpolate(
    localFrame,
    [Math.max(0, scene.durationInFrames - 10), scene.durationInFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const opacity = Math.min(fadeIn, fadeOut);

  return (
    <AbsoluteFill style={{ opacity }}>
      <ThreeCanvas
        width={width}
        height={height}
        camera={{ position: cam.pos, fov: 42 }}
        style={{ position: "absolute", inset: 0 }}
      >
        <fog attach="fog" args={[palette.fogColor, palette.fogNear, palette.fogFar]} />

        <AtmosphericSkyDome palette={palette} />

        {/* Cinema 3-Point + Backlit Lighting Rig */}
        <ambientLight color={palette.ambientColor} intensity={palette.ambientIntensity} />
        <directionalLight
          position={palette.keyPos}
          color={palette.keyColor}
          intensity={palette.keyIntensity}
        />
        <pointLight
          position={palette.rimPos}
          color={palette.rimColor}
          intensity={palette.rimIntensity}
          distance={14}
        />
        <hemisphereLight
          args={[palette.ambientColor, palette.fillColor, palette.fillIntensity]}
        />

        {/* World Stage + Characters — gently elevated above lower-third caption zone */}
        <group position={[0, 0.12, 0]} rotation={cam.rot}>
          <DioramaStage stage={scene.stage} palette={palette} />
          {scene.characters.map((ch) => (
            <DioramaFigure key={ch.id} spec={ch} frame={localFrame} />
          ))}
          <AtmosphericWeather
            mode={scene.weather ?? "dust"}
            frame={localFrame}
            color={palette.shaftColor}
          />
        </group>
      </ThreeCanvas>

      {/* Atmospheric Color Grade Tint + Optical Vignette + Lower Scrim */}
      <AbsoluteFill
        style={{
          background: `${palette.gradeTint}`,
          mixBlendMode: "screen",
          pointerEvents: "none",
        }}
      />
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle at 50% 42%, transparent 28%, rgba(4,6,14,0.62) 100%), linear-gradient(180deg, rgba(4,6,14,0.42) 0%, rgba(4,6,14,0) 22%, rgba(4,6,14,0) 60%, rgba(4,6,14,0.88) 100%)",
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
};

const OpeningTitle: React.FC<{ title: string; accent: string }> = ({
  title,
  accent,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const op = interpolate(
    frame,
    [0, 14, durationInFrames - 18, durationInFrames],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const ty = interpolate(frame, [0, 18], [16, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });

  return (
    <div
      style={{
        position: "absolute",
        top: 132,
        left: 48,
        right: 48,
        textAlign: "center",
        opacity: op,
        translate: `0px ${ty}px`,
        fontFamily: "'Georgia', 'Times New Roman', serif",
      }}
    >
      <div
        style={{
          display: "inline-block",
          width: 48,
          height: 2,
          background: `linear-gradient(90deg, transparent, ${accent}, transparent)`,
          marginBottom: 14,
        }}
      />
      <div
        style={{
          color: "rgba(255, 250, 242, 0.97)",
          fontSize: 34,
          fontWeight: 700,
          lineHeight: 1.26,
          textShadow: "0 6px 28px rgba(0,0,0,0.95)",
        }}
      >
        {title}
      </div>
    </div>
  );
};

const EditorialCaptions: React.FC<{
  captions: StoryWord[];
  keywords: Set<string>;
  accent: string;
}> = ({ captions, keywords, accent }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const nowMs = (frame / fps) * 1000;

  const pages: StoryWord[][] = [];
  for (let i = 0; i < captions.length; i += 4) {
    pages.push(captions.slice(i, i + 4));
  }

  const activePage = pages.find(
    (p) => nowMs >= p[0].startMs - 100 && nowMs <= p[p.length - 1].endMs + 280
  );
  if (!activePage) return null;

  const pageFade = interpolate(nowMs - activePage[0].startMs, [-80, 140], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        left: 42,
        right: 42,
        bottom: 222,
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        alignItems: "center",
        gap: "10px 16px",
        opacity: pageFade,
        fontFamily: "'Segoe UI', system-ui, -apple-system, sans-serif",
      }}
    >
      {activePage.map((item, idx) => {
        const clean = item.text.trim();
        const norm = clean.toLowerCase().replace(/[^a-z0-9\-]/g, "");
        const isActive = nowMs >= item.startMs && nowMs <= item.endMs + 110;
        const isPast = nowMs > item.endMs + 110;
        const isKeyword = keywords.has(norm);

        const localMs = Math.max(0, nowMs - item.startMs);
        const popScale = isActive
          ? interpolate(localMs, [0, 150], [0.96, 1.045], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.22, 1, 0.36, 1),
            })
          : 1;

        return (
          <span
            key={`${clean}-${idx}`}
            style={{
              fontSize: 40,
              fontWeight: isActive || isKeyword ? 800 : 600,
              padding: "0 2px",
              color: isActive
                ? "#FDE68A"
                : isKeyword && isPast
                  ? accent
                  : isPast
                    ? "rgba(255,255,255,0.95)"
                    : "rgba(255,255,255,0.56)",
              scale: String(popScale),
              textShadow: isActive
                ? "0 0 26px rgba(245, 158, 11, 0.78), 0 4px 18px rgba(0,0,0,0.95)"
                : "0 4px 16px rgba(0,0,0,0.95)",
              letterSpacing: "-0.01em",
            }}
          >
            {clean}
          </span>
        );
      })}
    </div>
  );
};

export const PrismDioramaStory: React.FC<DioramaVideoPlan> = ({
  openingTitle,
  narrationFile,
  ambientBgmFile,
  brandHandle,
  accentColor = "#F59E0B",
  highlightKeywords = [],
  scenes,
  captions,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const keywordSet = useMemo(
    () => new Set(highlightKeywords.map((k) => k.toLowerCase())),
    [highlightKeywords]
  );

  const progressPct = interpolate(frame, [0, durationInFrames], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const twistScene = scenes.find((s) => s.beatTag === "twist");
  const punchScene = scenes.find((s) => s.beatTag === "punchline");

  return (
    <AbsoluteFill style={{ backgroundColor: "#070B18" }}>
      {/* Multi-Shot Procedural Diorama Stages */}
      {scenes.map((scene, idx) => (
        <Sequence
          key={`${scene.beatTag}-${idx}`}
          from={scene.startFrame}
          durationInFrames={scene.durationInFrames}
        >
          <DioramaSceneShot scene={scene} />
        </Sequence>
      ))}

      {/* Clean Text-Free Thin Progress Line */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 6,
          background: "rgba(255,255,255,0.12)",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${progressPct}%`,
            background: `linear-gradient(90deg, ${accentColor}, #FDE68A)`,
            boxShadow: "0 0 14px rgba(245, 158, 11, 0.65)",
          }}
        />
      </div>

      {/* Subtle Opening Editorial Title */}
      <Sequence from={8} durationInFrames={108}>
        <OpeningTitle title={openingTitle} accent={accentColor} />
      </Sequence>

      {/* Optional Minimal Brand Handle */}
      {brandHandle ? (
        <div
          style={{
            position: "absolute",
            top: 32,
            right: 30,
            color: "rgba(255,255,255,0.55)",
            fontFamily: "'Segoe UI', system-ui, sans-serif",
            fontSize: 16,
            fontWeight: 600,
          }}
        >
          {brandHandle}
        </div>
      ) : null}

      {/* Word-Synced Editorial Captions */}
      <EditorialCaptions
        captions={captions}
        keywords={keywordSet}
        accent={accentColor}
      />

      {/* Audio Layers */}
      <Audio src={staticFile(narrationFile)} volume={1.0} />
      {ambientBgmFile ? (
        <Audio src={staticFile(ambientBgmFile)} volume={0.18} />
      ) : null}
      {twistScene ? (
        <Sequence from={Math.max(0, twistScene.startFrame - 6)} durationInFrames={36}>
          <Audio src={staticFile("sfx/whoosh.wav")} volume={0.13} />
        </Sequence>
      ) : null}
      {punchScene ? (
        <Sequence from={punchScene.startFrame} durationInFrames={40}>
          <Audio src={staticFile("sfx/ding.wav")} volume={0.11} />
        </Sequence>
      ) : null}
    </AbsoluteFill>
  );
};
