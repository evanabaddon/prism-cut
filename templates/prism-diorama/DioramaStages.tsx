import React from "react";
import { VolumetricLightShaft, type LightingPalette } from "./DioramaAtmosphere";
import type { StageId } from "./types";

const DioramaPlinth: React.FC<{ color?: string; rimColor?: string }> = ({
  color = "#131A2B",
  rimColor = "#24324D",
}) => (
  <group position={[0, -0.18, 0]}>
    <mesh>
      <cylinderGeometry args={[4.4, 4.7, 0.36, 36]} />
      <meshStandardMaterial color={color} roughness={0.85} metalness={0.08} />
    </mesh>
    <mesh position={[0, 0.185, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[4.28, 4.38, 48]} />
      <meshStandardMaterial
        color={rimColor}
        emissive={rimColor}
        emissiveIntensity={0.35}
        roughness={0.5}
      />
    </mesh>
  </group>
);

const RainyWindowStage: React.FC<{ palette: LightingPalette }> = ({ palette }) => (
  <group>
    <DioramaPlinth color="#111726" rimColor="#334155" />

    {/* Back architectural room wall with tall glowing rainy window cutout */}
    <mesh position={[-2.2, 2.2, -2.4]}>
      <boxGeometry args={[2.6, 4.6, 0.3]} />
      <meshStandardMaterial color="#141B2D" roughness={0.85} />
    </mesh>
    <mesh position={[2.2, 2.2, -2.4]}>
      <boxGeometry args={[2.6, 4.6, 0.3]} />
      <meshStandardMaterial color="#141B2D" roughness={0.85} />
    </mesh>
    <mesh position={[0, 0.45, -2.4]}>
      <boxGeometry args={[1.9, 1.0, 0.3]} />
      <meshStandardMaterial color="#141B2D" roughness={0.85} />
    </mesh>
    <mesh position={[0, 4.0, -2.4]}>
      <boxGeometry args={[1.9, 1.0, 0.3]} />
      <meshStandardMaterial color="#141B2D" roughness={0.85} />
    </mesh>

    {/* Window glowing glass pane + mullions */}
    <mesh position={[0, 2.25, -2.48]}>
      <planeGeometry args={[1.82, 2.65]} />
      <meshStandardMaterial
        color="#38BDF8"
        emissive="#1D4ED8"
        emissiveIntensity={0.95}
        roughness={0.2}
      />
    </mesh>
    <mesh position={[0, 2.25, -2.32]}>
      <boxGeometry args={[0.07, 2.65, 0.1]} />
      <meshStandardMaterial color="#0F172A" roughness={0.7} />
    </mesh>
    <mesh position={[0, 2.25, -2.32]}>
      <boxGeometry args={[1.82, 0.07, 0.1]} />
      <meshStandardMaterial color="#0F172A" roughness={0.7} />
    </mesh>

    {/* Volumetric moonlight / amber shaft pouring diagonally across the room */}
    <VolumetricLightShaft
      position={[0.1, 1.8, -0.65]}
      rotation={[0.52, 0, -0.15]}
      radiusTop={0.55}
      radiusBottom={1.85}
      height={4.8}
      color={palette.shaftColor}
      opacity={palette.shaftOpacity * 1.25}
    />

    {/* Cozy desk + warm glowing practical desk lamp */}
    <mesh position={[1.15, 0.42, -0.7]}>
      <boxGeometry args={[1.35, 0.08, 0.72]} />
      <meshStandardMaterial color="#3B271D" roughness={0.78} />
    </mesh>
    <mesh position={[1.55, 0.65, -0.78]}>
      <cylinderGeometry args={[0.04, 0.11, 0.38, 12]} />
      <meshStandardMaterial color="#1E293B" roughness={0.5} metalness={0.4} />
    </mesh>
    <mesh position={[1.55, 0.94, -0.78]}>
      <coneGeometry args={[0.24, 0.22, 16, 1, true]} />
      <meshStandardMaterial
        color="#FDE68A"
        emissive="#F59E0B"
        emissiveIntensity={1.6}
        side={2}
      />
    </mesh>
    <pointLight position={[1.55, 0.85, -0.6]} intensity={2.6} distance={5.5} color="#F59E0B" />

    {/* Warm coffee mug on desk */}
    <mesh position={[0.92, 0.53, -0.55]}>
      <cylinderGeometry args={[0.06, 0.052, 0.14, 14]} />
      <meshStandardMaterial color="#F8FAFC" roughness={0.45} />
    </mesh>
  </group>
);

const WarmCafeStage: React.FC<{ palette: LightingPalette }> = ({ palette }) => (
  <group>
    <DioramaPlinth color="#241714" rimColor="#78350F" />

    {/* Warm café wooden table */}
    <mesh position={[0, 0.68, 0]}>
      <cylinderGeometry args={[0.95, 0.95, 0.09, 28]} />
      <meshStandardMaterial color="#5C3A28" roughness={0.72} />
    </mesh>
    <mesh position={[0, 0.34, 0]}>
      <cylinderGeometry args={[0.1, 0.14, 0.68, 14]} />
      <meshStandardMaterial color="#1F1716" roughness={0.6} metalness={0.3} />
    </mesh>

    {/* 3 Coffee cups on the table */}
    {[
      [-0.36, 0.79, 0.18],
      [0.34, 0.79, 0.15],
      [0.02, 0.79, -0.32],
    ].map(([cx, cy, cz], i) => (
      <mesh key={i} position={[cx, cy, cz]}>
        <cylinderGeometry args={[0.065, 0.055, 0.13, 14]} />
        <meshStandardMaterial color="#FEF3C7" roughness={0.45} />
      </mesh>
    ))}

    {/* Three warm glowing pendant lamps overhead + golden light cones */}
    {[-1.35, 0, 1.35].map((lx, i) => (
      <group key={i} position={[lx, 2.85, -0.2 + (i === 1 ? 0.2 : -0.35)]}>
        <mesh position={[0, 0.75, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 1.5, 6]} />
          <meshStandardMaterial color="#1C1917" />
        </mesh>
        <mesh>
          <coneGeometry args={[0.26, 0.22, 18]} />
          <meshStandardMaterial color="#292524" roughness={0.5} metalness={0.3} />
        </mesh>
        <mesh position={[0, -0.1, 0]}>
          <sphereGeometry args={[0.09, 14, 14]} />
          <meshStandardMaterial
            color="#FFFBEB"
            emissive="#F59E0B"
            emissiveIntensity={2.2}
          />
        </mesh>
        <VolumetricLightShaft
          position={[0, -1.45, 0]}
          radiusTop={0.14}
          radiusBottom={1.15}
          height={2.8}
          color={palette.shaftColor}
          opacity={0.18}
        />
      </group>
    ))}
    <pointLight position={[0, 2.4, 0.2]} intensity={3.2} distance={8} color="#FBBF24" />

    {/* Distant warm bokeh café window lights in background */}
    {[-2.4, -1.3, 0.2, 1.6, 2.6].map((bx, i) => (
      <mesh key={i} position={[bx, 1.35 + (i % 2) * 0.55, -3.6]}>
        <circleGeometry args={[0.22 + (i % 3) * 0.08, 20]} />
        <meshBasicMaterial
          color={i % 2 === 0 ? "#FDE68A" : "#FB923C"}
          transparent
          opacity={0.34}
          depthWrite={false}
        />
      </mesh>
    ))}
  </group>
);

const GlassOfficeStage: React.FC<{ palette: LightingPalette }> = ({ palette }) => (
  <group>
    <DioramaPlinth color="#0F172A" rimColor="#1E3A8A" />

    {/* Tall architectural glass pillars */}
    {[-2.5, -1.25, 1.25, 2.5].map((px, i) => (
      <mesh key={i} position={[px, 2.1, -2.6]}>
        <boxGeometry args={[0.28, 4.4, 0.28]} />
        <meshStandardMaterial color="#1E293B" roughness={0.65} metalness={0.25} />
      </mesh>
    ))}

    {/* Minimalist work desk + glowing laptop casting soft light */}
    <mesh position={[0, 0.65, 0.25]}>
      <boxGeometry args={[1.9, 0.08, 0.85]} />
      <meshStandardMaterial color="#1E293B" roughness={0.6} />
    </mesh>
    <mesh position={[0, 0.84, 0.1]} rotation={[-0.22, 0, 0]}>
      <boxGeometry args={[0.52, 0.34, 0.03]} />
      <meshStandardMaterial
        color="#BAE6FD"
        emissive="#38BDF8"
        emissiveIntensity={1.25}
      />
    </mesh>
    <pointLight position={[0, 1.0, 0.4]} intensity={1.9} distance={4.5} color="#7DD3FC" />

    <VolumetricLightShaft
      position={[0, 2.6, -1.2]}
      rotation={[0.22, 0, 0.1]}
      radiusTop={0.45}
      radiusBottom={2.1}
      height={5.2}
      color={palette.shaftColor}
      opacity={palette.shaftOpacity}
    />
  </group>
);

const QuietBalconyStage: React.FC<{ palette: LightingPalette }> = ({ palette }) => (
  <group>
    <DioramaPlinth color="#13192B" rimColor="#3B4A70" />

    {/* Balcony concrete floor edge + minimal glass/iron railing */}
    <mesh position={[0, 0.92, -1.25]}>
      <boxGeometry args={[4.4, 0.07, 0.09]} />
      <meshStandardMaterial color="#334155" roughness={0.5} metalness={0.4} />
    </mesh>
    {[-2.0, -1.0, 0, 1.0, 2.0].map((rx, i) => (
      <mesh key={i} position={[rx, 0.46, -1.25]}>
        <boxGeometry args={[0.06, 0.92, 0.06]} />
        <meshStandardMaterial color="#1E293B" roughness={0.6} metalness={0.35} />
      </mesh>
    ))}

    {/* Distant miniature city skyline silhouettes with tiny warm lit windows */}
    {[
      { x: -3.2, h: 3.1, z: -5.4, w: 0.95 },
      { x: -1.8, h: 4.2, z: -6.2, w: 1.05 },
      { x: -0.3, h: 2.8, z: -5.8, w: 0.9 },
      { x: 1.2, h: 4.6, z: -6.4, w: 1.1 },
      { x: 2.8, h: 3.5, z: -5.5, w: 0.95 },
    ].map((b, i) => (
      <group key={i} position={[b.x, b.h / 2 - 1.2, b.z]}>
        <mesh>
          <boxGeometry args={[b.w, b.h, 0.85]} />
          <meshStandardMaterial color="#0E1529" roughness={0.85} />
        </mesh>
        {/* Warm tiny city windows */}
        {[0.4, -0.1, -0.6].map((wy, wi) => (
          <mesh key={wi} position={[(wi % 2 === 0 ? -0.18 : 0.16), wy, 0.44]}>
            <planeGeometry args={[0.16, 0.1]} />
            <meshBasicMaterial color="#FDE68A" />
          </mesh>
        ))}
      </group>
    ))}

    <VolumetricLightShaft
      position={[1.5, 2.3, -2.5]}
      rotation={[0.32, 0, -0.25]}
      radiusTop={0.4}
      radiusBottom={2.1}
      height={5.6}
      color={palette.shaftColor}
      opacity={palette.shaftOpacity * 1.1}
    />
  </group>
);

const DawnHorizonStage: React.FC<{ palette: LightingPalette }> = ({ palette }) => (
  <group>
    {/* Layered Monument-Valley-inspired terraced paper hillside */}
    <DioramaPlinth color="#271C36" rimColor="#F59E0B" />
    <mesh position={[0, -0.32, -2.4]} rotation={[0, 0.12, 0]}>
      <cylinderGeometry args={[5.8, 6.4, 0.5, 32]} />
      <meshStandardMaterial color="#312042" roughness={0.82} flatShading />
    </mesh>
    <mesh position={[-2.6, 0.25, -4.6]} rotation={[0, 0.4, 0]}>
      <coneGeometry args={[2.5, 1.9, 7]} />
      <meshStandardMaterial color="#3B234A" roughness={0.85} flatShading />
    </mesh>
    <mesh position={[2.8, 0.35, -5.0]} rotation={[0, -0.3, 0]}>
      <coneGeometry args={[2.8, 2.3, 7]} />
      <meshStandardMaterial color="#452750" roughness={0.85} flatShading />
    </mesh>

    {/* Warm timber overlook bench */}
    <mesh position={[0, 0.38, -0.4]}>
      <boxGeometry args={[1.65, 0.08, 0.42]} />
      <meshStandardMaterial color="#5C3A28" roughness={0.75} />
    </mesh>
    <mesh position={[-0.65, 0.19, -0.4]}>
      <boxGeometry args={[0.08, 0.38, 0.36]} />
      <meshStandardMaterial color="#3B251A" roughness={0.8} />
    </mesh>
    <mesh position={[0.65, 0.19, -0.4]}>
      <boxGeometry args={[0.08, 0.38, 0.36]} />
      <meshStandardMaterial color="#3B251A" roughness={0.8} />
    </mesh>

    {/* Dramatic Golden-Hour Backlit God Rays fanning over the horizon */}
    <VolumetricLightShaft
      position={[-0.6, 2.1, -3.4]}
      rotation={[0.45, 0, 0.22]}
      radiusTop={0.55}
      radiusBottom={2.6}
      height={6.4}
      color={palette.shaftColor}
      opacity={palette.shaftOpacity * 1.15}
    />
    <VolumetricLightShaft
      position={[0.7, 2.1, -3.4]}
      rotation={[0.45, 0, -0.22]}
      radiusTop={0.55}
      radiusBottom={2.6}
      height={6.4}
      color={palette.shaftColor}
      opacity={palette.shaftOpacity}
    />
  </group>
);

export const DioramaStage: React.FC<{
  stage: StageId;
  palette: LightingPalette;
}> = ({ stage, palette }) => {
  switch (stage) {
    case "rainy-window":
      return <RainyWindowStage palette={palette} />;
    case "warm-cafe":
      return <WarmCafeStage palette={palette} />;
    case "glass-office":
      return <GlassOfficeStage palette={palette} />;
    case "quiet-balcony":
      return <QuietBalconyStage palette={palette} />;
    case "dawn-horizon":
      return <DawnHorizonStage palette={palette} />;
  }
};
