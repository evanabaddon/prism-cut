import React from "react";
import * as THREE from "three";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useVideoConfig } from "remotion";
import {
  AtmosphericSkyDome,
  AtmosphericWeather,
  DriftingClouds3D,
  LIGHTING_PRESETS,
  OpticalBokehOrbs,
} from "./DioramaAtmosphere";
import { DioramaFigure } from "./DioramaFigures";
import { DioramaStage } from "./DioramaStages";
import type { DioramaCharacterSpec, LightingPresetId, StageId } from "./types";

export interface DioramaCoverProps {
  headline: string;
  highlightTail: string;
  subline: string;
  stage: StageId;
  lighting: LightingPresetId;
  weather?: "none" | "rain" | "dust" | "embers";
  /** Optional zero-dependency optical bokeh & peripheral lens blur for portrait covers (default: false). */
  cinematicDof?: boolean;
  characters: DioramaCharacterSpec[];
}

export const PrismDioramaCover: React.FC<DioramaCoverProps> = ({
  headline,
  highlightTail,
  subline,
  stage,
  lighting,
  weather = "dust",
  cinematicDof = false,
  characters,
}) => {
  const { width, height } = useVideoConfig();
  const s = width / 720;
  const palette = LIGHTING_PRESETS[lighting];

  const showOutdoorClouds =
    stage === "dawn-horizon" ||
    stage === "quiet-balcony" ||
    stage === "glass-office" ||
    stage === "starting-track" ||
    stage === "suburban-street" ||
    stage === "river-bridge" ||
    stage === "rooftop-stars";

  return (
    <AbsoluteFill style={{ backgroundColor: palette.skyTop }}>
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
        camera={{ position: [0.05, 1.24, 5.9], fov: 44 }}
        style={{ position: "absolute", inset: 0 }}
      >
        <fog attach="fog" args={[palette.fogColor, palette.fogNear, palette.fogFar]} />
        <AtmosphericSkyDome palette={palette} />
        {showOutdoorClouds ? <DriftingClouds3D palette={palette} frame={24} /> : null}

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

        {/* Balanced framing: R3F aims at (0,0,0), so y=-0.68 places full travelers & horizon cleanly right above lower-third title */}
        <group position={[0, -0.68, 0]} rotation={[0.02, -0.05, 0]}>
          <DioramaStage stage={stage} palette={palette} />
          {characters.map((ch) => (
            <DioramaFigure key={ch.id} spec={ch} palette={palette} frame={24} />
          ))}
          <AtmosphericWeather mode={weather} frame={24} color={palette.shaftColor} />
          {cinematicDof ? (
            <OpticalBokehOrbs palette={palette} frame={24} intensity={0.95} />
          ) : null}
        </group>
      </ThreeCanvas>

      {cinematicDof ? (
        <AbsoluteFill
          style={{
            backdropFilter: `blur(${(4.5 * s).toFixed(1)}px)`,
            WebkitBackdropFilter: `blur(${(4.5 * s).toFixed(1)}px)`,
            maskImage:
              "radial-gradient(ellipse 40% 36% at 50% 38%, transparent 45%, rgba(0,0,0,0.42) 74%, black 100%)",
            WebkitMaskImage:
              "radial-gradient(ellipse 40% 36% at 50% 38%, transparent 45%, rgba(0,0,0,0.42) 74%, black 100%)",
            pointerEvents: "none",
          }}
        />
      ) : null}

      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle at 50% 35%, transparent 24%, rgba(5,7,14,0.5) 100%), linear-gradient(180deg, rgba(5,7,14,0.26) 0%, rgba(5,7,14,0) 22%, rgba(5,7,14,0.72) 64%, rgba(5,7,14,0.96) 100%)",
        }}
      />

      {/* Clean Editorial Lower-Third Typography — Responsive at 720p & 1080p, Zero AI Meta-Labels */}
      <div
        style={{
          position: "absolute",
          bottom: Math.round(128 * s),
          left: Math.round(46 * s),
          right: Math.round(46 * s),
          display: "flex",
          flexDirection: "column",
          gap: Math.round(16 * s),
        }}
      >
        <div
          style={{
            width: Math.round(58 * s),
            height: Math.max(3, Math.round(3 * s)),
            background: "linear-gradient(90deg, #F59E0B, #FDE68A)",
            borderRadius: 999,
          }}
        />
        <div
          style={{
            color: "#FFFFFF",
            fontFamily: "'Georgia', 'Times New Roman', serif",
            fontSize: Math.round(52 * s),
            fontWeight: 700,
            lineHeight: 1.14,
            textShadow: "0 8px 32px rgba(0,0,0,0.95)",
          }}
        >
          {headline}{" "}
          <span style={{ color: "#FDE68A" }}>{highlightTail}</span>
        </div>
        <div
          style={{
            color: "rgba(255,255,255,0.82)",
            fontFamily: "'Segoe UI', system-ui, sans-serif",
            fontSize: Math.round(22 * s),
            fontWeight: 500,
            lineHeight: 1.4,
          }}
        >
          {subline}
        </div>
      </div>
    </AbsoluteFill>
  );
};
