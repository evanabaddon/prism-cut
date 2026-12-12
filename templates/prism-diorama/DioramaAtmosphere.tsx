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
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  keyColor: string;
  keyIntensity: number;
  keyPos: [number, number, number]; // Locked to sun/moon direction!
  rimColor: string;
  rimIntensity: number;
  rimPos: [number, number, number];
  sunDiscColor: string;
  sunDiscPos: [number, number, number];
  sunDiscScale: number;
  shaftColor: string;
  shaftOpacity: number;
  cloudColor: string;
  cloudRimColor: string;
  lightSide: "left" | "right" | "back";
  gradeTint: string;
}

export const LIGHTING_PRESETS: Record<LightingPresetId, LightingPalette> = {
  "midnight-rain": {
    skyTop: "#060A17",
    skyMid: "#13203D",
    skyHorizon: "#253D63",
    fogColor: "#111B33",
    fogNear: 9.5,
    fogFar: 28,
    ambientColor: "#6B8BB8",
    ambientIntensity: 0.42,
    hemiSky: "#4B6FA5",
    hemiGround: "#2C1F1A",
    hemiIntensity: 0.72,
    keyColor: "#FDBA74",
    keyIntensity: 2.3,
    keyPos: [4.2, 4.8, 3.8],
    rimColor: "#38BDF8",
    rimIntensity: 2.4,
    rimPos: [-4.0, 3.4, -2.8],
    sunDiscColor: "#BAE6FD",
    sunDiscPos: [-3.2, 4.4, -14.0],
    sunDiscScale: 0.95,
    shaftColor: "#93C5FD",
    shaftOpacity: 0.16,
    cloudColor: "#1E2D4F",
    cloudRimColor: "#60A5FA",
    lightSide: "right",
    gradeTint: "rgba(18, 36, 72, 0.12)",
  },
  "amber-cafe": {
    skyTop: "#1A1014",
    skyMid: "#3F231F",
    skyHorizon: "#A6562E",
    fogColor: "#261616",
    fogNear: 10.0,
    fogFar: 26,
    ambientColor: "#FDE68A",
    ambientIntensity: 0.48,
    hemiSky: "#FDBA74",
    hemiGround: "#3B1F16",
    hemiIntensity: 0.85,
    keyColor: "#FCD34D",
    keyIntensity: 2.6,
    keyPos: [2.4, 5.2, 3.2],
    rimColor: "#FB923C",
    rimIntensity: 1.9,
    rimPos: [-3.8, 2.8, -2.5],
    sunDiscColor: "#FDE68A",
    sunDiscPos: [1.2, 3.2, -13.0],
    sunDiscScale: 1.45,
    shaftColor: "#FCD34D",
    shaftOpacity: 0.21,
    cloudColor: "#4A2724",
    cloudRimColor: "#FDBA74",
    lightSide: "right",
    gradeTint: "rgba(180, 83, 9, 0.08)",
  },
  "storm-indigo": {
    skyTop: "#080D1C",
    skyMid: "#1C294A",
    skyHorizon: "#415482",
    fogColor: "#17223E",
    fogNear: 8.5,
    fogFar: 24,
    ambientColor: "#818CF8",
    ambientIntensity: 0.44,
    hemiSky: "#64748B",
    hemiGround: "#1E1B3A",
    hemiIntensity: 0.78,
    keyColor: "#E0F2FE",
    keyIntensity: 2.1,
    keyPos: [-4.2, 5.4, 3.2],
    rimColor: "#60A5FA",
    rimIntensity: 2.6,
    rimPos: [3.8, 3.0, -3.2],
    sunDiscColor: "#C7D2FE",
    sunDiscPos: [-3.0, 4.0, -14.0],
    sunDiscScale: 1.1,
    shaftColor: "#A5B4FC",
    shaftOpacity: 0.18,
    cloudColor: "#233054",
    cloudRimColor: "#93C5FD",
    lightSide: "left",
    gradeTint: "rgba(30, 41, 82, 0.14)",
  },
  "golden-dawn": {
    skyTop: "#1B1B3A",
    skyMid: "#8D4359",
    skyHorizon: "#FDBA74",
    fogColor: "#5C354C",
    fogNear: 10.5,
    fogFar: 30,
    ambientColor: "#C4B5FD", // violet-blue shadows (never muddy brown!)
    ambientIntensity: 0.52,
    hemiSky: "#FDBA74",
    hemiGround: "#4C3575",
    hemiIntensity: 0.92,
    keyColor: "#FFE4B5",
    keyIntensity: 3.1,
    keyPos: [1.2, 3.4, -5.8], // Backlit low golden sun locked to sun disc
    rimColor: "#F59E0B",
    rimIntensity: 2.6,
    rimPos: [3.2, 2.8, 3.2],
    sunDiscColor: "#FFFBEB",
    sunDiscPos: [0.4, 2.2, -13.5],
    sunDiscScale: 2.5,
    shaftColor: "#FDE68A",
    shaftOpacity: 0.24,
    cloudColor: "#6B3A5E",
    cloudRimColor: "#FDE68A",
    lightSide: "back",
    gradeTint: "rgba(245, 158, 11, 0.06)",
  },
  "studio-paper": {
    skyTop: "#1C293E",
    skyMid: "#364B68",
    skyHorizon: "#758CA8",
    fogColor: "#2C3D55",
    fogNear: 10.0,
    fogFar: 28,
    ambientColor: "#E2E8F0",
    ambientIntensity: 0.56,
    hemiSky: "#E0F2FE",
    hemiGround: "#334155",
    hemiIntensity: 0.88,
    keyColor: "#FFF7ED",
    keyIntensity: 2.5,
    keyPos: [4.4, 5.8, 4.2],
    rimColor: "#38BDF8",
    rimIntensity: 1.9,
    rimPos: [-4.2, 3.2, -3.2],
    sunDiscColor: "#F8FAFC",
    sunDiscPos: [3.4, 4.8, -14.5],
    sunDiscScale: 1.15,
    shaftColor: "#E2E8F0",
    shaftOpacity: 0.14,
    cloudColor: "#475B78",
    cloudRimColor: "#E2E8F0",
    lightSide: "right",
    gradeTint: "rgba(15, 23, 42, 0.05)",
  },
  "twilight-rose": {
    skyTop: "#1A1530",
    skyMid: "#62355D",
    skyHorizon: "#F29979",
    fogColor: "#3B2444",
    fogNear: 10.0,
    fogFar: 28,
    ambientColor: "#D8B4FE",
    ambientIntensity: 0.5,
    hemiSky: "#FDBA74",
    hemiGround: "#31204A",
    hemiIntensity: 0.86,
    keyColor: "#FED7AA",
    keyIntensity: 2.6,
    keyPos: [-3.4, 3.8, -4.8],
    rimColor: "#FB7185",
    rimIntensity: 2.3,
    rimPos: [3.6, 2.8, 2.8],
    sunDiscColor: "#FFEDD5",
    sunDiscPos: [-2.4, 2.3, -13.5],
    sunDiscScale: 2.0,
    shaftColor: "#FDA4AF",
    shaftOpacity: 0.2,
    cloudColor: "#572D52",
    cloudRimColor: "#FDBA74",
    lightSide: "left",
    gradeTint: "rgba(190, 65, 110, 0.08)",
  },
  "moonlit-teal": {
    skyTop: "#06151C",
    skyMid: "#103240",
    skyHorizon: "#235C6B",
    fogColor: "#0D242E",
    fogNear: 9.0,
    fogFar: 26,
    ambientColor: "#5EEAD4",
    ambientIntensity: 0.44,
    hemiSky: "#38BDF8",
    hemiGround: "#132A2E",
    hemiIntensity: 0.78,
    keyColor: "#CCFBF1",
    keyIntensity: 2.2,
    keyPos: [3.8, 5.2, 3.0],
    rimColor: "#2DD4BF",
    rimIntensity: 2.5,
    rimPos: [-3.8, 3.0, -3.2],
    sunDiscColor: "#E0F2FE",
    sunDiscPos: [2.8, 4.4, -14.0],
    sunDiscScale: 1.15,
    shaftColor: "#5EEAD4",
    shaftOpacity: 0.17,
    cloudColor: "#143742",
    cloudRimColor: "#99F6E4",
    lightSide: "right",
    gradeTint: "rgba(13, 148, 136, 0.09)",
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
          float h = clamp((normalize(vWorldPos).y + 0.12) * 1.38, 0.0, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.42, h));
          col = mix(col, uTop, smoothstep(0.36, 1.0, h));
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
          float core = smoothstep(0.34, 0.0, d);
          float glow = pow(clamp(1.0 - d, 0.0, 1.0), 2.3) * 0.72;
          gl_FragColor = vec4(uColor, clamp(core + glow, 0.0, 1.0));
        }
      `,
    });
  }, [palette.sunDiscColor]);

  return (
    <group>
      <mesh material={skyMat}>
        <sphereGeometry args={[32, 32, 20]} />
      </mesh>
      <mesh
        position={palette.sunDiscPos}
        scale={[palette.sunDiscScale * 4.6, palette.sunDiscScale * 4.6, 1]}
        material={haloMat}
      >
        <planeGeometry args={[1, 1]} />
      </mesh>
    </group>
  );
};

/**
 * Drifting 3D Sculpted Volumetric Clouds (multi-puff silhouettes catching rim light)
 */
export const DriftingClouds3D: React.FC<{
  palette: LightingPalette;
  frame: number;
}> = ({ palette, frame }) => {
  const clusters = [
    { x: -4.2, y: 4.1, z: -10.2, s: 1.1, speed: 0.0045 },
    { x: 0.8, y: 4.8, z: -11.5, s: 1.35, speed: 0.0032 },
    { x: 4.5, y: 3.7, z: -9.8, s: 0.95, speed: 0.0052 },
    { x: -1.8, y: 3.2, z: -12.0, s: 1.2, speed: 0.0028 },
  ];

  return (
    <group>
      {clusters.map((c, ci) => {
        const driftX = ((c.x + frame * c.speed + 8) % 16) - 8;
        return (
          <group key={ci} position={[driftX, c.y, c.z]} scale={[c.s, c.s * 0.62, c.s * 0.7]}>
            {[
              [-0.85, -0.08, 0, 0.58],
              [-0.25, 0.22, 0.12, 0.76],
              [0.42, 0.12, -0.05, 0.68],
              [0.95, -0.1, 0.06, 0.5],
            ].map(([px, py, pz, r], pi) => (
              <mesh key={pi} position={[px, py, pz]}>
                <dodecahedronGeometry args={[r, 1]} />
                <meshStandardMaterial
                  color={palette.cloudColor}
                  emissive={palette.cloudRimColor}
                  emissiveIntensity={0.22}
                  roughness={0.92}
                  flatShading
                />
              </mesh>
            ))}
          </group>
        );
      })}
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
      x: (rand() - 0.5) * 10.0,
      y: rand() * 7.5 - 0.6,
      z: (rand() - 0.5) * 7.5 - 1.0,
      speed: 0.015 + rand() * 0.028,
      size: 0.016 + rand() * 0.026,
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
    () => makeSeededParticles(mode === "rain" ? 84 : 56, mode === "rain" ? 901 : 407),
    [mode]
  );

  if (mode === "none") return null;

  if (mode === "rain") {
    return (
      <group>
        {items.map((p, idx) => {
          const y = 6.2 - ((p.y + frame * (p.speed * 5.4) + 7.5) % 8.0);
          return (
            <mesh key={idx} position={[p.x, y, p.z]} rotation={[0, 0, -0.11]}>
              <cylinderGeometry args={[0.004, 0.004, 0.36, 4]} />
              <meshBasicMaterial
                color="#BAE6FD"
                transparent
                opacity={0.32}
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
        const y = ((p.y + frame * p.speed + 2.0) % 7.2) - 0.8;
        const x = p.x + Math.sin(frame * 0.022 + p.phase) * 0.28;
        return (
          <mesh key={idx} position={[x, y, p.z]}>
            <octahedronGeometry args={[p.size * (isEmbers ? 1.25 : 1.0), 0]} />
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

/**
 * Zero-dependency Optical Bokeh Orbs (soft circular aperture discs in deep background & far-edge foreground).
 * Only mounted when optional `cinematicDof` is enabled — adds lush anamorphic/85mm depth without EffectComposer overhead.
 */
export const OpticalBokehOrbs: React.FC<{
  palette: LightingPalette;
  frame: number;
  intensity?: number;
}> = ({ palette, frame, intensity = 1.0 }) => {
  const bokehMatWarm = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(palette.keyColor) },
        uIntensity: { value: intensity },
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
        uniform float uIntensity;
        varying vec2 vUv;
        void main() {
          float d = length(vUv - 0.5) * 2.0;
          // Creamy optical lens disc with subtle brighter aperture ring
          float disc = smoothstep(1.0, 0.72, d) * 0.42;
          float ring = smoothstep(0.95, 0.78, d) * smoothstep(0.55, 0.78, d) * 0.28;
          float alpha = clamp((disc + ring) * 0.52 * uIntensity, 0.0, 0.65);
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
  }, [palette.keyColor, intensity]);

  const bokehMatRim = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(palette.rimColor) },
        uIntensity: { value: intensity },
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
        uniform float uIntensity;
        varying vec2 vUv;
        void main() {
          float d = length(vUv - 0.5) * 2.0;
          float disc = smoothstep(1.0, 0.70, d) * 0.40;
          float ring = smoothstep(0.96, 0.80, d) * smoothstep(0.56, 0.78, d) * 0.26;
          float alpha = clamp((disc + ring) * 0.44 * uIntensity, 0.0, 0.55);
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
  }, [palette.rimColor, intensity]);

  // Background deep bokeh orbs + 2 soft peripheral foreground bokeh orbs (keeping hero center 100% clear)
  const orbs = [
    { x: -2.2, y: 2.8, z: -4.8, s: 0.72, warm: true, ph: 0.4 },
    { x: 1.9, y: 3.1, z: -5.2, s: 0.88, warm: false, ph: 1.2 },
    { x: -1.1, y: 1.9, z: -4.3, s: 0.56, warm: true, ph: 2.1 },
    { x: 2.5, y: 1.6, z: -4.6, s: 0.64, warm: true, ph: 3.0 },
    { x: 0.3, y: 3.6, z: -5.6, s: 0.92, warm: false, ph: 3.8 },
    { x: -2.6, y: 0.9, z: -4.1, s: 0.52, warm: false, ph: 4.5 },
    { x: 1.2, y: 0.7, z: -4.4, s: 0.48, warm: true, ph: 5.1 },
    // Far-edge foreground bokeh discs (never cross center hero)
    { x: -2.15, y: 0.45, z: 2.05, s: 0.95, warm: true, ph: 0.9 },
    { x: 2.2, y: 2.45, z: 1.95, s: 0.85, warm: false, ph: 2.7 },
  ];

  return (
    <group>
      {orbs.map((o, idx) => {
        const dy = Math.sin(frame * 0.018 + o.ph) * 0.09;
        const dx = Math.cos(frame * 0.013 + o.ph) * 0.06;
        return (
          <mesh
            key={idx}
            position={[o.x + dx, o.y + dy, o.z]}
            scale={[o.s, o.s, 1]}
            material={o.warm ? bokehMatWarm : bokehMatRim}
          >
            <planeGeometry args={[1, 1]} />
          </mesh>
        );
      })}
    </group>
  );
};
