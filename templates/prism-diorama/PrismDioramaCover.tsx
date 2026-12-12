import React from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useVideoConfig } from "remotion";
import {
  AtmosphericSkyDome,
  AtmosphericWeather,
  LIGHTING_PRESETS,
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
  characters: DioramaCharacterSpec[];
}

export const PrismDioramaCover: React.FC<DioramaCoverProps> = ({
  headline,
  highlightTail,
  subline,
  stage,
  lighting,
  weather = "dust",
  characters,
}) => {
  const { width, height } = useVideoConfig();
  const palette = LIGHTING_PRESETS[lighting];

  return (
    <AbsoluteFill style={{ backgroundColor: palette.skyTop }}>
      <ThreeCanvas
        width={width}
        height={height}
        camera={{ position: [0.05, 1.38, 6.2], fov: 44 }}
        style={{ position: "absolute", inset: 0 }}
      >
        <fog attach="fog" args={[palette.fogColor, palette.fogNear, palette.fogFar]} />
        <AtmosphericSkyDome palette={palette} />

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

        {/* Balanced framing: full figures with generous headroom above the lower-third title */}
        <group position={[0, 0.35, 0]} rotation={[-0.04, -0.05, 0]}>
          <DioramaStage stage={stage} palette={palette} />
          {characters.map((ch) => (
            <DioramaFigure key={ch.id} spec={ch} frame={24} />
          ))}
          <AtmosphericWeather mode={weather} frame={24} color={palette.shaftColor} />
        </group>
      </ThreeCanvas>

      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle at 50% 35%, transparent 22%, rgba(5,7,14,0.52) 100%), linear-gradient(180deg, rgba(5,7,14,0.28) 0%, rgba(5,7,14,0) 24%, rgba(5,7,14,0.74) 64%, rgba(5,7,14,0.96) 100%)",
        }}
      />

      {/* Clean Editorial Lower-Third Typography — Zero AI Meta-Labels */}
      <div
        style={{
          position: "absolute",
          bottom: 132,
          left: 46,
          right: 46,
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        <div
          style={{
            width: 58,
            height: 3,
            background: "linear-gradient(90deg, #F59E0B, #FDE68A)",
            borderRadius: 999,
          }}
        />
        <div
          style={{
            color: "#FFFFFF",
            fontFamily: "'Georgia', 'Times New Roman', serif",
            fontSize: 54,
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
            fontSize: 22,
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
