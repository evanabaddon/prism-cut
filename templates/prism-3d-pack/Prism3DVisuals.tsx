import React, { useMemo } from "react";
import * as THREE from "three";
import { ThreeCanvas } from "@remotion/three";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

export type Visual3DKind =
  | "bar-chart"
  | "donut-gauge"
  | "globe-pins"
  | "comparison-scale"
  | "timeline-path"
  | "anatomy-capsule"
  | "money-stack"
  | "social-feed"
  | "brain-nodes"
  | "phone-mockup";

export interface Prism3DVisualProps {
  kind: Visual3DKind;
  primaryColor?: string;
  secondaryColor?: string;
  /** Numeric emphasis (e.g. 0.82 for 82% donut gauge, or 0..1 tilt for comparison scale) */
  value?: number;
  /** Normalized bar heights (0..1) for bar-chart or timeline-path milestones */
  values?: number[];
  width?: number;
  height?: number;
}

const StudioLights: React.FC<{ primary: string; secondary: string }> = ({
  primary,
  secondary,
}) => (
  <>
    <ambientLight intensity={0.55} />
    <directionalLight position={[4, 6, 5]} intensity={1.35} color="#FFF8EB" />
    <pointLight position={[-3.5, 2.5, 3.2]} intensity={2.4} color={primary} />
    <pointLight position={[3.5, -1.5, 3.0]} intensity={2.0} color={secondary} />
  </>
);

/** 1. BAR CHART 3D — Rising beveled metallic columns with glowing top caps */
const BarChartMesh: React.FC<{
  frame: number;
  fps: number;
  primary: string;
  secondary: string;
  values: number[];
}> = ({ frame, fps, primary, secondary, values }) => {
  const bars = values.length >= 2 ? values.slice(0, 5) : [0.3, 0.55, 0.78, 1.0];
  const spinY = interpolate(frame, [0, 120], [-0.42, 0.36], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <group rotation={[0.24, spinY, 0]} position={[0, -0.75, 0]}>
      <mesh position={[0, -0.06, 0]}>
        <boxGeometry args={[bars.length * 0.78 + 0.5, 0.1, 1.15]} />
        <meshStandardMaterial color="#111827" roughness={0.35} metalness={0.5} />
      </mesh>
      {bars.map((v, i) => {
        const delay = i * Math.round(0.12 * fps);
        const grow = interpolate(frame - delay, [0, Math.round(0.55 * fps)], [0.05, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.bezier(0.22, 1, 0.36, 1),
        });
        const h = Math.max(0.15, v * 2.15 * grow);
        const x = (i - (bars.length - 1) / 2) * 0.76;
        const isPeak = i === bars.length - 1;
        const col = isPeak ? secondary : primary;
        return (
          <group key={i} position={[x, h * 0.5, 0]}>
            <mesh>
              <boxGeometry args={[0.48, h, 0.48]} />
              <meshStandardMaterial
                color={col}
                emissive={col}
                emissiveIntensity={isPeak ? 0.42 : 0.18}
                metalness={0.35}
                roughness={0.22}
              />
            </mesh>
            <mesh position={[0, h * 0.5 + 0.03, 0]}>
              <boxGeometry args={[0.5, 0.05, 0.5]} />
              <meshStandardMaterial color="#FFFBEB" emissive={col} emissiveIntensity={0.85} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

/** 2. DONUT GAUGE 3D — Sweeping metallic ring arc for percentage stats (>80%, 90%, etc.) */
const DonutGaugeMesh: React.FC<{
  frame: number;
  fps: number;
  primary: string;
  secondary: string;
  value: number;
}> = ({ frame, fps, primary, secondary, value }) => {
  const pct = Math.max(0.08, Math.min(1.0, value));
  const fill = interpolate(frame, [0, Math.round(0.85 * fps)], [0.02, pct], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const tiltY = Math.sin(frame * 0.035) * 0.32;
  const tiltX = 0.28 + Math.cos(frame * 0.025) * 0.08;

  return (
    <group rotation={[tiltX, tiltY, 0]}>
      {/* Dark metallic track ring */}
      <mesh>
        <torusGeometry args={[1.25, 0.2, 24, 64]} />
        <meshStandardMaterial color="#1E293B" metalness={0.55} roughness={0.35} />
      </mesh>
      {/* Animated glowing active arc */}
      <mesh rotation={[0, 0, Math.PI * 0.5]}>
        <torusGeometry args={[1.25, 0.24, 24, 64, Math.PI * 2 * fill]} />
        <meshStandardMaterial
          color={primary}
          emissive={primary}
          emissiveIntensity={0.48}
          metalness={0.35}
          roughness={0.18}
        />
      </mesh>
      {/* Inner faceted pulsing crystal core */}
      <mesh rotation={[frame * 0.02, frame * 0.03, 0]}>
        <octahedronGeometry args={[0.52, 0]} />
        <meshStandardMaterial
          color={secondary}
          emissive={secondary}
          emissiveIntensity={0.55}
          metalness={0.3}
          roughness={0.2}
          flatShading
        />
      </mesh>
      {/* Orbiting precision outer ticks */}
      {Array.from({ length: 12 }).map((_, i) => {
        const ang = (i / 12) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(ang) * 1.68, Math.sin(ang) * 1.68, 0]} rotation={[0, 0, ang]}>
            <boxGeometry args={[0.12, 0.035, 0.04]} />
            <meshStandardMaterial color="#E2E8F0" emissive={secondary} emissiveIntensity={0.35} />
          </mesh>
        );
      })}
    </group>
  );
};

/** 3. GLOBE PINS 3D — Stylized rotating wireframe+obsidian Earth with glowing location pins & flight arcs */
const GlobePinsMesh: React.FC<{
  frame: number;
  primary: string;
  secondary: string;
}> = ({ frame, primary, secondary }) => {
  const rotY = frame * 0.018;
  const pins: Array<[number, number, number]> = [
    [0.95, 0.55, 0.65],
    [-0.85, 0.72, 0.62],
    [0.35, -0.52, 1.08],
    [-0.45, -0.25, -1.12],
  ];

  return (
    <group rotation={[0.22, rotY, 0.1]}>
      <mesh>
        <sphereGeometry args={[1.22, 28, 22]} />
        <meshStandardMaterial color="#0F172A" metalness={0.4} roughness={0.5} />
      </mesh>
      <mesh scale={[1.015, 1.015, 1.015]}>
        <icosahedronGeometry args={[1.22, 2]} />
        <meshStandardMaterial color={secondary} emissive={secondary} emissiveIntensity={0.32} wireframe />
      </mesh>
      {/* Equatorial & Meridian glowing orbital rings */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.52, 0.018, 12, 64]} />
        <meshStandardMaterial color={primary} emissive={primary} emissiveIntensity={0.85} />
      </mesh>
      <mesh rotation={[0.45, 0.8, 0]}>
        <torusGeometry args={[1.66, 0.012, 12, 64]} />
        <meshStandardMaterial color={secondary} emissive={secondary} emissiveIntensity={0.65} />
      </mesh>
      {/* Glowing location beacon pins */}
      {pins.map(([px, py, pz], i) => {
        const pulse = 1 + Math.sin(frame * 0.14 + i * 1.4) * 0.22;
        return (
          <mesh key={i} position={[px, py, pz]} scale={[pulse, pulse, pulse]}>
            <sphereGeometry args={[0.11, 14, 14]} />
            <meshStandardMaterial color="#FFFBEB" emissive={i % 2 === 0 ? primary : secondary} emissiveIntensity={1.6} />
          </mesh>
        );
      })}
    </group>
  );
};

/** 4. COMPARISON SCALE 3D — Dynamic metallic balance scale tipping toward the winning side */
const ComparisonScaleMesh: React.FC<{
  frame: number;
  fps: number;
  primary: string;
  secondary: string;
  value: number;
}> = ({ frame, fps, primary, secondary, value }) => {
  const targetTilt = (value - 0.5) * 0.55; // negative = left heavier, positive = right heavier
  const tilt = interpolate(frame, [0, Math.round(0.9 * fps)], [0, targetTilt], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  }) + Math.sin(frame * 0.06) * 0.03;

  return (
    <group rotation={[0.15, Math.sin(frame * 0.025) * 0.25, 0]} position={[0, -0.35, 0]}>
      {/* Central pedestal + pillar */}
      <mesh position={[0, -0.75, 0]}>
        <cylinderGeometry args={[0.55, 0.72, 0.2, 24]} />
        <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[0.08, 0.11, 1.75, 16]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.75} roughness={0.2} />
      </mesh>
      {/* Pivoting balance beam + dual trays */}
      <group position={[0, 0.98, 0]} rotation={[0, 0, tilt]}>
        <mesh>
          <boxGeometry args={[2.75, 0.09, 0.14]} />
          <meshStandardMaterial color="#E2E8F0" metalness={0.75} roughness={0.2} />
        </mesh>
        {[-1.25, 1.25].map((tx, i) => {
          const col = i === 0 ? secondary : primary;
          const isWinner = (i === 1 && targetTilt >= 0) || (i === 0 && targetTilt < 0);
          return (
            <group key={i} position={[tx, -0.58, 0]} rotation={[0, 0, -tilt]}>
              <mesh position={[0, 0.28, 0]}>
                <cylinderGeometry args={[0.015, 0.015, 0.56, 8]} />
                <meshStandardMaterial color="#CBD5E1" metalness={0.7} />
              </mesh>
              <mesh>
                <cylinderGeometry args={[0.56, 0.38, 0.12, 20]} />
                <meshStandardMaterial color={col} emissive={col} emissiveIntensity={isWinner ? 0.5 : 0.18} metalness={0.4} roughness={0.25} />
              </mesh>
              <mesh position={[0, 0.24, 0]} rotation={[0.3, frame * 0.03 * (i === 0 ? 1 : -1), 0]}>
                <dodecahedronGeometry args={[isWinner ? 0.28 : 0.18, 0]} />
                <meshStandardMaterial color="#FFFBEB" emissive={col} emissiveIntensity={0.8} flatShading />
              </mesh>
            </group>
          );
        })}
      </group>
    </group>
  );
};

/** 5. TIMELINE PATH 3D — Sweeping glowing milestone pathway lighting up step-by-step */
const TimelinePathMesh: React.FC<{
  frame: number;
  fps: number;
  primary: string;
  secondary: string;
  values: number[];
}> = ({ frame, fps, primary, secondary, values }) => {
  const count = Math.max(3, Math.min(5, values.length || 4));
  const yaw = interpolate(frame, [0, 120], [-0.38, 0.28], { extrapolateRight: "clamp" });

  return (
    <group rotation={[0.32, yaw, 0]} position={[0, -0.25, 0]}>
      {/* Glowing horizontal rail */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[3.6, 0.08, 0.18]} />
        <meshStandardMaterial color="#1E293B" metalness={0.5} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[3.5, 0.03, 0.06]} />
        <meshStandardMaterial color={primary} emissive={primary} emissiveIntensity={0.95} />
      </mesh>
      {Array.from({ length: count }).map((_, i) => {
        const x = (i - (count - 1) / 2) * 1.02;
        const pop = interpolate(frame - i * Math.round(0.22 * fps), [0, 14], [0.01, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.bezier(0.22, 1, 0.36, 1),
        });
        const isFinal = i === count - 1;
        const col = isFinal ? secondary : primary;
        const pillarH = 0.45 + i * 0.25;
        return (
          <group key={i} position={[x, 0, 0]} scale={[pop, pop, pop]}>
            <mesh position={[0, pillarH * 0.5, 0]}>
              <cylinderGeometry args={[0.07, 0.1, pillarH, 14]} />
              <meshStandardMaterial color={col} emissive={col} emissiveIntensity={0.35} metalness={0.4} roughness={0.2} />
            </mesh>
            <mesh position={[0, pillarH + 0.18, 0]} rotation={[frame * 0.02, frame * 0.04, 0]}>
              <octahedronGeometry args={[isFinal ? 0.28 : 0.2, 0]} />
              <meshStandardMaterial color="#FFFBEB" emissive={col} emissiveIntensity={isFinal ? 1.2 : 0.75} flatShading />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

/** 6. ANATOMY CAPSULE 3D — Glossy dual-tone supplement/health capsule + orbiting vitamin/molecule spheres */
const AnatomyCapsuleMesh: React.FC<{
  frame: number;
  primary: string;
  secondary: string;
}> = ({ frame, primary, secondary }) => {
  const spinY = frame * 0.03;
  const bob = Math.sin(frame * 0.07) * 0.12;

  return (
    <group position={[0, bob, 0]}>
      <group rotation={[0.35, spinY, -0.52]}>
        {/* Top glossy colored half */}
        <mesh position={[0, 0.42, 0]}>
          <capsuleGeometry args={[0.48, 0.55, 16, 28]} />
          <meshStandardMaterial color={primary} emissive={primary} emissiveIntensity={0.35} roughness={0.14} metalness={0.22} />
        </mesh>
        {/* Bottom porcelain/amber half */}
        <mesh position={[0, -0.42, 0]}>
          <capsuleGeometry args={[0.46, 0.55, 16, 28]} />
          <meshStandardMaterial color="#FEF3C7" emissive={secondary} emissiveIntensity={0.22} roughness={0.22} metalness={0.15} />
        </mesh>
      </group>
      {/* Orbiting glowing molecular rings & particles */}
      <mesh rotation={[Math.PI * 0.36, spinY * 0.8, 0.3]}>
        <torusGeometry args={[1.48, 0.022, 12, 64]} />
        <meshStandardMaterial color={secondary} emissive={secondary} emissiveIntensity={0.9} />
      </mesh>
      {[0, 2.09, 4.18].map((ang, i) => {
        const a = ang + frame * 0.045;
        return (
          <mesh key={i} position={[Math.cos(a) * 1.48, Math.sin(a * 0.7) * 0.55, Math.sin(a) * 1.48]}>
            <sphereGeometry args={[0.14, 16, 16]} />
            <meshStandardMaterial color="#FFFBEB" emissive={i % 2 === 0 ? primary : secondary} emissiveIntensity={1.25} />
          </mesh>
        );
      })}
    </group>
  );
};

/** 7. MONEY STACK 3D — Rising gold coins & metallic finance vault bars (Rp / USD / Budget topics) */
const MoneyStackMesh: React.FC<{
  frame: number;
  fps: number;
  primary: string;
  secondary: string;
}> = ({ frame, fps, primary, secondary }) => {
  const rotY = interpolate(frame, [0, 120], [-0.45, 0.4], { extrapolateRight: "clamp" });

  return (
    <group rotation={[0.28, rotY, 0]} position={[0, -0.55, 0]}>
      {/* Three ascending coin stacks */}
      {[
        { x: -1.1, coins: 4, col: primary },
        { x: 0.0, coins: 7, col: "#F59E0B" },
        { x: 1.1, coins: 10, col: "#FBBF24" },
      ].map((st, si) => (
        <group key={si} position={[st.x, 0, 0]}>
          {Array.from({ length: st.coins }).map((_, ci) => {
            const appear = interpolate(
              frame - (si * 6 + ci * 2),
              [0, Math.round(0.28 * fps)],
              [0, 1],
              { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.22, 1, 0.36, 1) }
            );
            return (
              <mesh key={ci} position={[0, ci * 0.16 * appear, 0]} scale={[appear, 1, appear]}>
                <cylinderGeometry args={[0.42, 0.42, 0.12, 24]} />
                <meshStandardMaterial
                  color={st.col}
                  emissive={si === 2 ? secondary : "#B45309"}
                  emissiveIntensity={0.28}
                  metalness={0.72}
                  roughness={0.22}
                />
              </mesh>
            );
          })}
        </group>
      ))}
      {/* Spinning hero gold coin hovering above peak */}
      <mesh position={[1.1, 2.05 + Math.sin(frame * 0.08) * 0.08, 0]} rotation={[Math.PI / 2, 0, frame * 0.06]}>
        <cylinderGeometry args={[0.38, 0.38, 0.08, 28]} />
        <meshStandardMaterial color="#FDE68A" emissive="#F59E0B" emissiveIntensity={0.65} metalness={0.85} roughness={0.15} />
      </mesh>
    </group>
  );
};

/** 8. SOCIAL FEED 3D — Orbiting curved 3D glass notification cards & glowing pulse badges */
const SocialFeedMesh: React.FC<{
  frame: number;
  primary: string;
  secondary: string;
}> = ({ frame, primary, secondary }) => {
  const sway = Math.sin(frame * 0.03) * 0.28;
  const cards = [
    { pos: [-0.95, 0.52, -0.25] as [number, number, number], rotY: 0.25, col: primary },
    { pos: [0.0, 0.0, 0.32] as [number, number, number], rotY: 0, col: secondary },
    { pos: [0.95, -0.45, -0.18] as [number, number, number], rotY: -0.25, col: primary },
  ];

  return (
    <group rotation={[0.12, sway, 0]}>
      {cards.map((c, i) => {
        const bob = Math.sin(frame * 0.07 + i * 1.8) * 0.1;
        return (
          <group key={i} position={[c.pos[0], c.pos[1] + bob, c.pos[2]]} rotation={[0, c.rotY, 0]}>
            <mesh>
              <boxGeometry args={[1.45, 0.62, 0.1]} />
              <meshStandardMaterial color="#111827" roughness={0.25} metalness={0.4} />
            </mesh>
            {/* Glowing avatar dot + message lines */}
            <mesh position={[-0.48, 0, 0.06]}>
              <sphereGeometry args={[0.14, 16, 16]} />
              <meshStandardMaterial color={c.col} emissive={c.col} emissiveIntensity={1.1} />
            </mesh>
            <mesh position={[0.14, 0.1, 0.06]}>
              <boxGeometry args={[0.82, 0.08, 0.02]} />
              <meshStandardMaterial color="#F8FAFC" emissive="#E2E8F0" emissiveIntensity={0.4} />
            </mesh>
            <mesh position={[0.04, -0.1, 0.06]}>
              <boxGeometry args={[0.62, 0.07, 0.02]} />
              <meshStandardMaterial color="#94A3B8" />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

/** 9. BRAIN NODES 3D — Glowing 3D neural constellation network for mindset / AI / psychology topics */
const BrainNodesMesh: React.FC<{
  frame: number;
  primary: string;
  secondary: string;
}> = ({ frame, primary, secondary }) => {
  const nodes = useMemo<Array<[number, number, number]>>(
    () => [
      [0, 0, 0],
      [-1.05, 0.65, 0.35],
      [1.08, 0.55, 0.25],
      [-0.85, -0.72, 0.45],
      [0.92, -0.68, -0.35],
      [0.05, 1.1, -0.45],
      [-0.15, -1.05, -0.4],
      [0.45, 0.25, 1.05],
      [-0.52, -0.15, -0.98],
    ],
    []
  );

  const lineGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = new THREE.Vector3(...nodes[i]);
        const b = new THREE.Vector3(...nodes[j]);
        if (a.distanceTo(b) < 1.85) {
          pts.push(a, b);
        }
      }
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [nodes]);

  return (
    <group rotation={[0.2, frame * 0.022, 0.08]}>
      <lineSegments geometry={lineGeo}>
        <lineBasicMaterial color={secondary} transparent opacity={0.55} />
      </lineSegments>
      {nodes.map(([nx, ny, nz], i) => {
        const pulse = 1 + Math.sin(frame * 0.12 + i * 0.9) * 0.2;
        const isCore = i === 0;
        const col = i % 2 === 0 ? primary : secondary;
        return (
          <mesh key={i} position={[nx, ny, nz]} scale={[pulse, pulse, pulse]}>
            <icosahedronGeometry args={[isCore ? 0.32 : 0.16, 1]} />
            <meshStandardMaterial color="#FFFBEB" emissive={col} emissiveIntensity={isCore ? 1.4 : 0.9} flatShading />
          </mesh>
        );
      })}
    </group>
  );
};

/** 10. PHONE MOCKUP 3D — Sleek floating 3D metallic smartphone frame with glowing screen */
const PhoneMockupMesh: React.FC<{
  frame: number;
  primary: string;
  secondary: string;
}> = ({ frame, primary, secondary }) => {
  const rotY = Math.sin(frame * 0.032) * 0.42;
  const bob = Math.sin(frame * 0.065) * 0.1;

  return (
    <group position={[0, bob, 0]} rotation={[0.14, rotY, -0.06]}>
      <mesh>
        <boxGeometry args={[1.38, 2.55, 0.14]} />
        <meshStandardMaterial color="#18181B" metalness={0.82} roughness={0.2} />
      </mesh>
      <mesh position={[0, 0, 0.075]}>
        <planeGeometry args={[1.22, 2.36]} />
        <meshStandardMaterial color="#0F172A" emissive={primary} emissiveIntensity={0.32} roughness={0.18} />
      </mesh>
      {/* Floating UI bars hovering slightly in front of glass screen */}
      {[0.65, 0.12, -0.42].map((y, i) => (
        <mesh key={i} position={[0, y, 0.16]}>
          <boxGeometry args={[0.96, 0.32, 0.04]} />
          <meshStandardMaterial
            color={i === 0 ? secondary : "#1E293B"}
            emissive={i === 0 ? secondary : primary}
            emissiveIntensity={i === 0 ? 0.65 : 0.28}
          />
        </mesh>
      ))}
    </group>
  );
};

/**
 * Unified Zero-Token Reusable 3D Visual Renderer.
 * Drop directly inside any Remotion Podcast / Explainer card!
 */
export const Prism3DVisual: React.FC<Prism3DVisualProps> = ({
  kind,
  primaryColor = "#FF6B00",
  secondaryColor = "#FFB300",
  value = 0.82,
  values = [0.28, 0.54, 0.78, 1.0],
  width = 540,
  height = 360,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <ThreeCanvas
      width={width}
      height={height}
      camera={{ position: [0, 0.35, 4.7], fov: 42 }}
      style={{ width, height }}
    >
      <StudioLights primary={primaryColor} secondary={secondaryColor} />
      {kind === "bar-chart" ? (
        <BarChartMesh frame={frame} fps={fps} primary={primaryColor} secondary={secondaryColor} values={values} />
      ) : null}
      {kind === "donut-gauge" ? (
        <DonutGaugeMesh frame={frame} fps={fps} primary={primaryColor} secondary={secondaryColor} value={value} />
      ) : null}
      {kind === "globe-pins" ? (
        <GlobePinsMesh frame={frame} primary={primaryColor} secondary={secondaryColor} />
      ) : null}
      {kind === "comparison-scale" ? (
        <ComparisonScaleMesh frame={frame} fps={fps} primary={primaryColor} secondary={secondaryColor} value={value} />
      ) : null}
      {kind === "timeline-path" ? (
        <TimelinePathMesh frame={frame} fps={fps} primary={primaryColor} secondary={secondaryColor} values={values} />
      ) : null}
      {kind === "anatomy-capsule" ? (
        <AnatomyCapsuleMesh frame={frame} primary={primaryColor} secondary={secondaryColor} />
      ) : null}
      {kind === "money-stack" ? (
        <MoneyStackMesh frame={frame} fps={fps} primary={primaryColor} secondary={secondaryColor} />
      ) : null}
      {kind === "social-feed" ? (
        <SocialFeedMesh frame={frame} primary={primaryColor} secondary={secondaryColor} />
      ) : null}
      {kind === "brain-nodes" ? (
        <BrainNodesMesh frame={frame} primary={primaryColor} secondary={secondaryColor} />
      ) : null}
      {kind === "phone-mockup" ? (
        <PhoneMockupMesh frame={frame} primary={primaryColor} secondary={secondaryColor} />
      ) : null}
    </ThreeCanvas>
  );
};
