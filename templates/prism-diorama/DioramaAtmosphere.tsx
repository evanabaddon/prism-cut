import React, { useMemo } from "react";
import * as THREE from "three";
import type { LightingPresetId } from "./types";

export interface LightingPalette {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  ambientColor: string;
  ambientIntensity: number;
  keyColor: string;
  keyIntensity: number;
  keyPos: [number, number, number];
  rimColor: string;
  rimIntensity: number;
  rimPos: [number, number, number];
  fillColor: string;
  fillIntensity: number;
  sunDiscColor: string;
  sunDiscPos: [number, number, number];
  sunDiscScale: number;
  shaftColor: string;
  shaftOpacity: number;
  gradeTint: string;
}

export const LIGHTING_PRESETS: Record<LightingPresetId, LightingPalette> = {
  "midnight-rain": {
    skyTop: "#070B18",
    skyMid: "#111B33",
    skyHorizon: "#1E2F4D",
    fogColor: "#0E162B",
    fogNear: 7.5,
    fogFar: 22,
    ambientColor: "#6B8BB8",
    ambientIntensity: 0.55,
    keyColor: "#FDBA74",
    keyIntensity: 2.1,
    keyPos: [3.2, 4.2, 3.6],
    rimColor: "#38BDF8",
    rimIntensity: 2.2,
    rimPos: [-3.8, 3.2, -2.5],
    fillColor: "#1E3A8A",
    fillIntensity: 0.85,
    sunDiscColor: "#BAE6FD",
    sunDiscPos: [-2.6, 3.8, -11.5],
    sunDiscScale: 0.85,
    shaftColor: "#93C5FD",
    shaftOpacity: 0.16,
    gradeTint: "rgba(15, 28, 58, 0.14)",
  },
  "amber-cafe": {
    skyTop: "#1B1218",
    skyMid: "#3A2322",
    skyHorizon: "#8C4A2F",
    fogColor: "#241618",
    fogNear: 8.5,
    fogFar: 22,
    ambientColor: "#FDE68A",
    ambientIntensity: 0.62,
    keyColor: "#FBBF24",
    keyIntensity: 2.6,
    keyPos: [0.6, 4.6, 2.2],
    rimColor: "#FB923C",
    rimIntensity: 1.9,
    rimPos: [-3.5, 2.6, -2.2],
    fillColor: "#6D28D9",
    fillIntensity: 0.55,
    sunDiscColor: "#FDE68A",
    sunDiscPos: [0.0, 2.8, -10.5],
    sunDiscScale: 1.4,
    shaftColor: "#FCD34D",
    shaftOpacity: 0.22,
    gradeTint: "rgba(180, 83, 9, 0.10)",
  },
  "storm-indigo": {
    skyTop: "#090D1C",
    skyMid: "#1B2542",
    skyHorizon: "#3B4A70",
    fogColor: "#151D35",
    fogNear: 6.5,
    fogFar: 19,
    ambientColor: "#818CF8",
    ambientIntensity: 0.52,
    keyColor: "#E0F2FE",
    keyIntensity: 1.7,
    keyPos: [-3.0, 5.0, 2.8],
    rimColor: "#60A5FA",
    rimIntensity: 2.6,
    rimPos: [3.2, 2.8, -3.0],
    fillColor: "#312E81",
    fillIntensity: 0.95,
    sunDiscColor: "#C7D2FE",
    sunDiscPos: [2.2, 3.2, -11.5],
    sunDiscScale: 1.0,
    shaftColor: "#A5B4FC",
    shaftOpacity: 0.18,
    gradeTint: "rgba(30, 41, 82, 0.16)",
  },
  "golden-dawn": {
    skyTop: "#1E1B3A",
    skyMid: "#7C3F58",
    skyHorizon: "#FDBA74",
    fogColor: "#4C2E47",
    fogNear: 8.5,
    fogFar: 24,
    ambientColor: "#C4B5FD", // violet-blue shadow fill (never muddy brown!)
    ambientIntensity: 0.72,
    keyColor: "#FDE68A",
    keyIntensity: 3.1,
    keyPos: [0.8, 2.2, -5.5], // signature backlit low sun!
    rimColor: "#F59E0B",
    rimIntensity: 2.8,
    rimPos: [2.5, 3.0, 2.8],
    fillColor: "#6366F1",
    fillIntensity: 0.85,
    sunDiscColor: "#FFFBEB",
    sunDiscPos: [0.0, 1.45, -10.5],
    sunDiscScale: 2.15,
    shaftColor: "#FDE68A",
    shaftOpacity: 0.25,
    gradeTint: "rgba(245, 158, 11, 0.08)",
  },
  "studio-paper": {
    skyTop: "#1E293B",
    skyMid: "#334155",
    skyHorizon: "#64748B",
    fogColor: "#263244",
    fogNear: 9.0,
    fogFar: 25,
    ambientColor: "#E2E8F0",
    ambientIntensity: 0.82,
    keyColor: "#FFF7ED",
    keyIntensity: 2.4,
    keyPos: [3.8, 5.5, 4.0],
    rimColor: "#38BDF8",
    rimIntensity: 1.8,
    rimPos: [-4.0, 3.0, -3.0],
    fillColor: "#94A3B8",
    fillIntensity: 0.75,
    sunDiscColor: "#F8FAFC",
    sunDiscPos: [2.8, 4.2, -12.0],
    sunDiscScale: 1.1,
    shaftColor: "#E2E8F0",
    shaftOpacity: 0.14,
    gradeTint: "rgba(15, 23, 42, 0.06)",
  },
};

export const AtmosphericSkyDome: React.FC<{ palette: LightingPalette }> = ({
  palette,
}) => {
  const skyMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color(palette.skyTop) },
        uMid: { value: new THREE.Color(palette.skyMid) },
        uHorizon: { value: new THREE.Color(palette.skyHorizon) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp((normalize(vWorldPos).y + 0.15) * 1.35, 0.0, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.42, h));
          col = mix(col, uTop, smoothstep(0.38, 1.0, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
  }, [palette.skyTop, palette.skyMid, palette.skyHorizon]);

  const haloMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(palette.sunDiscColor) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          float d = length(vUv - 0.5) * 2.0;
          float core = smoothstep(0.38, 0.0, d);
          float glow = pow(clamp(1.0 - d, 0.0, 1.0), 2.4) * 0.68;
          gl_FragColor = vec4(uColor, clamp(core + glow, 0.0, 1.0));
        }
      `,
    });
  }, [palette.sunDiscColor]);

  return (
    <group>
      <mesh material={skyMat}>
        <sphereGeometry args={[28, 32, 20]} />
      </mesh>
      <mesh
        position={palette.sunDiscPos}
        scale={[palette.sunDiscScale * 4.2, palette.sunDiscScale * 4.2, 1]}
        material={haloMat}
      >
        <planeGeometry args={[1, 1]} />
      </mesh>
    </group>
  );
};

export const VolumetricLightShaft: React.FC<{
  position: [number, number, number];
  rotation?: [number, number, number];
  radiusTop?: number;
  radiusBottom?: number;
  height?: number;
  color: string;
  opacity?: number;
}> = ({
  position,
  rotation = [0, 0, 0],
  radiusTop = 0.25,
  radiusBottom = 1.9,
  height = 5.4,
  color,
  opacity = 0.2,
}) => {
  const mat = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uOpacity: { value: opacity },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float verticalFade = smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
          float edgeSoft = pow(abs(dot(vNormal, vViewDir)), 1.45);
          float alpha = verticalFade * edgeSoft * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
  }, [color, opacity]);

  return (
    <mesh position={position} rotation={rotation} material={mat}>
      <cylinderGeometry args={[radiusTop, radiusBottom, height, 28, 1, true]} />
    </mesh>
  );
};

interface ParticleSeed {
  x: number;
  y: number;
  z: number;
  speed: number;
  size: number;
  phase: number;
}

function makeSeededParticles(count: number, seed: number): ParticleSeed[] {
  const out: ParticleSeed[] = [];
  let s = seed;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < count; i++) {
    out.push({
      x: (rand() - 0.5) * 9.5,
      y: rand() * 7.5 - 1.0,
      z: (rand() - 0.5) * 7.5 - 1.2,
      speed: 0.015 + rand() * 0.03,
      size: 0.018 + rand() * 0.028,
      phase: rand() * Math.PI * 2,
    });
  }
  return out;
}

export const AtmosphericWeather: React.FC<{
  mode: "none" | "rain" | "dust" | "embers";
  frame: number;
  color: string;
}> = ({ mode, frame, color }) => {
  const items = useMemo(
    () => makeSeededParticles(mode === "rain" ? 70 : 48, mode === "rain" ? 901 : 407),
    [mode]
  );

  if (mode === "none") return null;

  if (mode === "rain") {
    return (
      <group>
        {items.map((p, idx) => {
          const y = 6.2 - ((p.y + frame * (p.speed * 5.2) + 7.5) % 8.2);
          return (
            <mesh key={idx} position={[p.x, y, p.z]} rotation={[0, 0, -0.1]}>
              <cylinderGeometry args={[0.005, 0.005, 0.34, 4]} />
              <meshBasicMaterial
                color="#BAE6FD"
                transparent
                opacity={0.34}
                depthWrite={false}
              />
            </mesh>
          );
        })}
      </group>
    );
  }

  const isEmbers = mode === "embers";
  return (
    <group>
      {items.map((p, idx) => {
        const y = ((p.y + frame * p.speed + 2.0) % 7.2) - 1.2;
        const x = p.x + Math.sin(frame * 0.022 + p.phase) * 0.28;
        return (
          <mesh key={idx} position={[x, y, p.z]}>
            <octahedronGeometry args={[p.size * (isEmbers ? 1.2 : 1.0), 0]} />
            <meshBasicMaterial
              color={isEmbers ? "#FDE68A" : color}
              transparent
              opacity={0.62}
              depthWrite={false}
            />
          </mesh>
        );
      })}
    </group>
  );
};
