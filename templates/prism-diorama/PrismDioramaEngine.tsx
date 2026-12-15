import React, { useMemo } from "react";
import * as THREE from "three";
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
  DriftingClouds3D,
  LIGHTING_PRESETS,
  OpticalBokehOrbs,
} from "./DioramaAtmosphere";
import { DioramaFigure } from "./DioramaFigures";
import { DioramaStage } from "./DioramaStages";
import type { CameraRigId, DioramaScenePlan, DioramaVideoPlan, StoryWord } from "./types";

/**
 * Continuous Low-Angle Cinematic Glide Rigs + subtle Dutch tilt (never static!)
 */
function getCameraTransform(
  rig: CameraRigId,
  progress: number
): { pos: [number, number, number]; rot: [number, number, number] } {
  const ease = Easing.bezier(0.37, 0, 0.63, 1)(progress);
  switch (rig) {
    case "wide-diorama":
      return {
        pos: [
          interpolate(ease, [0, 1], [-0.5, 0.5]),
          interpolate(ease, [0, 1], [1.18, 1.32]),
          interpolate(ease, [0, 1], [6.2, 5.55]),
        ],
        rot: [0.03, interpolate(ease, [0, 1], [-0.06, 0.06]), interpolate(ease, [0, 1], [-0.012, 0.012])],
      };
    case "medium-hero":
      return {
        pos: [
          interpolate(ease, [0, 1], [0.24, -0.24]),
          interpolate(ease, [0, 1], [1.14, 1.24]),
          interpolate(ease, [0, 1], [5.25, 4.75]),
        ],
        rot: [0.035, interpolate(ease, [0, 1], [0.04, -0.04]), interpolate(ease, [0, 1], [0.01, -0.01])],
      };
    case "two-shot":
      return {
        pos: [
          interpolate(ease, [0, 1], [-0.38, 0.38]),
          interpolate(ease, [0, 1], [1.16, 1.28]),
          interpolate(ease, [0, 1], [5.7, 5.15]),
        ],
        rot: [0.03, interpolate(ease, [0, 1], [-0.05, 0.05]), interpolate(ease, [0, 1], [-0.01, 0.01])],
      };
    case "over-shoulder":
      return {
        pos: [
          interpolate(ease, [0, 1], [-0.55, -0.18]),
          interpolate(ease, [0, 1], [1.18, 1.3]),
          interpolate(ease, [0, 1], [5.3, 4.75]),
        ],
        rot: [0.03, interpolate(ease, [0, 1], [-0.08, -0.02]), 0.012],
      };
    case "slow-orbit-rise":
      return {
        pos: [
          interpolate(ease, [0, 1], [-0.52, 0.52]),
          interpolate(ease, [0, 1], [1.12, 1.36]),
          interpolate(ease, [0, 1], [5.85, 5.2]),
        ],
        rot: [
          interpolate(ease, [0, 1], [0.04, 0.01]),
          interpolate(ease, [0, 1], [-0.07, 0.07]),
          interpolate(ease, [0, 1], [-0.012, 0.012]),
        ],
      };
    case "closeup-emotion":
      return {
        pos: [
          interpolate(ease, [0, 1], [0.12, -0.12]),
          interpolate(ease, [0, 1], [1.46, 1.54]),
          interpolate(ease, [0, 1], [3.95, 3.55]),
        ],
        rot: [
          interpolate(ease, [0, 1], [0.015, 0.005]),
          interpolate(ease, [0, 1], [0.025, -0.025]),
          interpolate(ease, [0, 1], [0.006, -0.006]),
        ],
      };
    case "dolly-push-in":
      return {
        pos: [
          interpolate(ease, [0, 1], [-0.08, 0.06]),
          interpolate(ease, [0, 1], [1.2, 1.38]),
          interpolate(ease, [0, 1], [6.1, 4.25]),
        ],
        rot: [
          interpolate(ease, [0, 1], [0.035, 0.012]),
          interpolate(ease, [0, 1], [-0.018, 0.018]),
          0,
        ],
      };
    case "crane-reveal":
      return {
        pos: [
          interpolate(ease, [0, 1], [-0.42, 0.16]),
          interpolate(ease, [0, 1], [2.25, 1.24]),
          interpolate(ease, [0, 1], [6.55, 5.25]),
        ],
        rot: [
          interpolate(ease, [0, 1], [-0.08, 0.025]),
          interpolate(ease, [0, 1], [-0.05, 0.02]),
          interpolate(ease, [0, 1], [-0.01, 0.005]),
        ],
      };
  }
}

interface ResolvedShot extends DioramaScenePlan {
  isSplitStart?: boolean;
  isSplitContinuation?: boolean;
}

const COMPLEMENTARY_RIG: Record<CameraRigId, CameraRigId> = {
  "wide-diorama": "dolly-push-in",
  "medium-hero": "closeup-emotion",
  "two-shot": "over-shoulder",
  "over-shoulder": "closeup-emotion",
  "slow-orbit-rise": "medium-hero",
  "closeup-emotion": "medium-hero",
  "dolly-push-in": "closeup-emotion",
  "crane-reveal": "medium-hero",
};

/**
 * Automatically splits beats longer than 8s (>240 frames) into 2 complementary camera shots
 * while preserving the exact startFrame and durationInFrames sum (zero A/V drift).
 */
function resolveScenesWithAutoSplit(
  scenes: DioramaScenePlan[],
  autoSplitLongBeats: boolean
): ResolvedShot[] {
  if (!autoSplitLongBeats) return scenes;
  const out: ResolvedShot[] = [];
  for (const sc of scenes) {
    if (sc.durationInFrames > 240) {
      const firstDur = Math.round(sc.durationInFrames * 0.52);
      const secondDur = sc.durationInFrames - firstDur;
      out.push({
        ...sc,
        durationInFrames: firstDur,
        isSplitStart: true,
      });
      out.push({
        ...sc,
        startFrame: sc.startFrame + firstDur,
        durationInFrames: secondDur,
        camera: COMPLEMENTARY_RIG[sc.camera] ?? "closeup-emotion",
        isSplitContinuation: true,
      });
    } else {
      out.push(sc);
    }
  }
  return out;
}

function getDofProfile(rig: CameraRigId): {
  blurPx: number;
  focusY: string;
  orbIntensity: number;
} {
  switch (rig) {
    case "closeup-emotion":
      return { blurPx: 6.5, focusY: "38%", orbIntensity: 1.15 };
    case "medium-hero":
    case "over-shoulder":
      return { blurPx: 4.5, focusY: "42%", orbIntensity: 0.9 };
    case "dolly-push-in":
    case "two-shot":
      return { blurPx: 3.5, focusY: "43%", orbIntensity: 0.75 };
    case "wide-diorama":
    case "crane-reveal":
    case "slow-orbit-rise":
      // Wide lenses naturally keep architecture sharp — subtle distant bokeh glow only
      return { blurPx: 0, focusY: "44%", orbIntensity: 0.42 };
  }
}

const DioramaSceneShot: React.FC<{
  scene: ResolvedShot;
  planCinematicDof: boolean;
}> = ({ scene, planCinematicDof }) => {
  const localFrame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const s = width / 720;

  const progress = Math.min(1, localFrame / Math.max(1, scene.durationInFrames));
  const palette = LIGHTING_PRESETS[scene.lighting];
  const cam = getCameraTransform(scene.camera, progress);
  const useDof = scene.cinematicDof ?? planCinematicDof;
  const dof = getDofProfile(scene.camera);

  // Instant clean cinema cut between auto-split angles; gentle fade between distinct story beats
  const fadeInFrames = scene.isSplitContinuation ? 3 : 10;
  const fadeOutFrames = scene.isSplitStart ? 3 : 10;
  const fadeIn = interpolate(localFrame, [0, fadeInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const fadeOut = interpolate(
    localFrame,
    [Math.max(0, scene.durationInFrames - fadeOutFrames), scene.durationInFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const opacity = Math.min(fadeIn, fadeOut);

  const showOutdoorClouds =
    scene.stage === "dawn-horizon" ||
    scene.stage === "quiet-balcony" ||
    scene.stage === "glass-office" ||
    scene.stage === "starting-track" ||
    scene.stage === "suburban-street" ||
    scene.stage === "river-bridge" ||
    scene.stage === "rooftop-stars";

  return (
    <AbsoluteFill style={{ opacity }}>
      <ThreeCanvas
        width={width}
        height={height}
        shadows="percentage"
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
          logarithmicDepthBuffer: true,
        }}
        camera={{ position: cam.pos, fov: 44 }}
        style={{ position: "absolute", inset: 0 }}
      >
        <fog attach="fog" args={[palette.fogColor, palette.fogNear, palette.fogFar]} />

        <AtmosphericSkyDome palette={palette} />
        {showOutdoorClouds ? <DriftingClouds3D palette={palette} frame={localFrame} /> : null}

        {/* Physically Motivated Locked-Sun Rig + Hemisphere Bounce + Real Soft Shadows */}
        <ambientLight color={palette.ambientColor} intensity={palette.ambientIntensity} />
        <hemisphereLight
          args={[palette.hemiSky, palette.hemiGround, palette.hemiIntensity]}
        />
        <directionalLight
          position={palette.keyPos}
          color={palette.keyColor}
          intensity={palette.keyIntensity}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-bias={-0.0008}
          shadow-radius={3.2}
          shadow-camera-left={-6}
          shadow-camera-right={6}
          shadow-camera-top={6}
          shadow-camera-bottom={-6}
        />
        <pointLight
          position={palette.rimPos}
          color={palette.rimColor}
          intensity={palette.rimIntensity}
          distance={16}
        />

        {/* World Stage + Painterly Cutout Characters — R3F looks at (0,0,0), so y=-0.98 puts character chest at 50% center, head ~26% down, feet ~75% down! */}
        <group position={[0, -0.98, 0]} rotation={cam.rot}>
          <DioramaStage stage={scene.stage} palette={palette} />
          {scene.characters.map((ch) => (
            <DioramaFigure
              key={ch.id}
              spec={ch}
              palette={palette}
              frame={localFrame}
            />
          ))}
          <AtmosphericWeather
            mode={scene.weather ?? "dust"}
            frame={localFrame}
            color={palette.shaftColor}
          />
          {useDof ? (
            <OpticalBokehOrbs
              palette={palette}
              frame={localFrame}
              intensity={dof.orbIntensity}
            />
          ) : null}
        </group>
      </ThreeCanvas>

      {/* Optional Zero-Dependency Optical Shallow Depth-of-Field (hero face stays 100% tack-sharp, outer edges melt into lens blur) */}
      {useDof && dof.blurPx > 0 ? (
        <AbsoluteFill
          style={{
            backdropFilter: `blur(${(dof.blurPx * s).toFixed(1)}px)`,
            WebkitBackdropFilter: `blur(${(dof.blurPx * s).toFixed(1)}px)`,
            maskImage: `radial-gradient(ellipse 38% 36% at 50% ${dof.focusY}, transparent 42%, rgba(0,0,0,0.45) 72%, black 100%)`,
            WebkitMaskImage: `radial-gradient(ellipse 38% 36% at 50% ${dof.focusY}, transparent 42%, rgba(0,0,0,0.45) 72%, black 100%)`,
            pointerEvents: "none",
          }}
        />
      ) : null}

      {/* Atmospheric Color Grade Tint + Optical Vignette + Clean Lower Scrim */}
      <AbsoluteFill
        style={{
          background: palette.gradeTint,
          mixBlendMode: "screen",
          pointerEvents: "none",
        }}
      />
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle at 50% 40%, transparent 28%, rgba(4,6,14,0.58) 100%), linear-gradient(180deg, rgba(4,6,14,0.34) 0%, rgba(4,6,14,0) 20%, rgba(4,6,14,0) 60%, rgba(4,6,14,0.88) 100%)",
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
  const { durationInFrames, width } = useVideoConfig();
  const s = width / 720;

  const op = interpolate(
    frame,
    [0, 14, durationInFrames - 18, durationInFrames],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const ty = interpolate(frame, [0, 18], [16 * s, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });

  return (
    <div
      style={{
        position: "absolute",
        top: Math.round(92 * s),
        left: Math.round(48 * s),
        right: Math.round(48 * s),
        textAlign: "center",
        opacity: op,
        translate: `0px ${ty}px`,
        fontFamily: "'Georgia', 'Times New Roman', serif",
      }}
    >
      <div
        style={{
          display: "inline-block",
          width: Math.round(48 * s),
          height: Math.max(2, Math.round(2 * s)),
          background: `linear-gradient(90deg, transparent, ${accent}, transparent)`,
          marginBottom: Math.round(14 * s),
        }}
      />
      <div
        style={{
          color: "rgba(255, 250, 242, 0.97)",
          fontSize: Math.round(32 * s),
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
  const { fps, width } = useVideoConfig();
  const s = width / 720;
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
        left: Math.round(42 * s),
        right: Math.round(42 * s),
        bottom: Math.round(165 * s),
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        alignItems: "center",
        gap: `${Math.round(10 * s)}px ${Math.round(16 * s)}px`,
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
              fontSize: Math.round(38 * s),
              fontWeight: isActive || isKeyword ? 800 : 600,
              padding: `0 ${Math.round(2 * s)}px`,
              color: isActive
                ? "#FDE68A"
                : isKeyword && isPast
                  ? accent
                  : isPast
                    ? "rgba(255,255,255,0.95)"
                    : "rgba(255,255,255,0.58)",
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
  bgmVolume = 1,
  brandHandle,
  accentColor = "#F59E0B",
  highlightKeywords = [],
  autoSplitLongBeats = true,
  cinematicDof = false,
  scenes,
  captions,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames, width } = useVideoConfig();
  const keywordSet = useMemo(
    () => new Set(highlightKeywords.map((k) => k.toLowerCase())),
    [highlightKeywords]
  );
  const resolvedScenes = useMemo(
    () => resolveScenesWithAutoSplit(scenes, autoSplitLongBeats),
    [scenes, autoSplitLongBeats]
  );

  const progressPct = interpolate(frame, [0, durationInFrames], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const twistScene = scenes.find((s) => s.beatTag === "twist");
  const punchScene = scenes.find((s) => s.beatTag === "punchline");

  return (
    <AbsoluteFill style={{ backgroundColor: "#070B18" }}>
      {resolvedScenes.map((scene, idx) => (
        <Sequence
          key={`${scene.beatTag}-${idx}`}
          from={scene.startFrame}
          durationInFrames={scene.durationInFrames}
        >
          <DioramaSceneShot scene={scene} planCinematicDof={cinematicDof} />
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

      <Sequence from={8} durationInFrames={108}>
        <OpeningTitle title={openingTitle} accent={accentColor} />
      </Sequence>

      {brandHandle ? (
        <div
          style={{
            position: "absolute",
            top: Math.round(32 * (width / 720)),
            right: Math.round(30 * (width / 720)),
            color: "rgba(255,255,255,0.55)",
            fontFamily: "'Segoe UI', system-ui, sans-serif",
            fontSize: Math.round(16 * (width / 720)),
            fontWeight: 600,
          }}
        >
          {brandHandle}
        </div>
      ) : null}

      <EditorialCaptions
        captions={captions}
        keywords={keywordSet}
        accent={accentColor}
      />

      {narrationFile ? <Audio src={staticFile(narrationFile)} volume={1.0} /> : null}
      {ambientBgmFile ? (
        <Audio src={staticFile(ambientBgmFile)} volume={bgmVolume} />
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
