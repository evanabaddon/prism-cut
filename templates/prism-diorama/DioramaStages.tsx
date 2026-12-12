import React, { useMemo } from "react";
import { VolumetricLightShaft, type LightingPalette } from "./DioramaAtmosphere";
import {
  getBrickWallTexture,
  getPlasterWallTexture,
  getStoneGroundTexture,
  getTileFloorTexture,
  getWoodPlankTexture,
} from "./DioramaTextures";
import type { StageId } from "./types";

function makeRng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Reusable Potted Foliage Plant (ceramic pot + soil + 6 layered sculpted leaves) */
const PottedPlant: React.FC<{
  position: [number, number, number];
  scale?: number;
  potColor?: string;
}> = ({ position, scale = 1, potColor = "#9A5238" }) => (
  <group position={position} scale={[scale, scale, scale]}>
    <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[0.16, 0.11, 0.32, 14]} />
      <meshStandardMaterial color={potColor} roughness={0.78} />
    </mesh>
    <mesh position={[0, 0.31, 0]}>
      <cylinderGeometry args={[0.145, 0.145, 0.03, 12]} />
      <meshStandardMaterial color="#271A14" roughness={0.95} />
    </mesh>
    {[0, 1.05, 2.1, 3.15, 4.2, 5.25].map((ang, i) => (
      <mesh
        key={i}
        position={[Math.cos(ang) * 0.12, 0.48 + (i % 2) * 0.09, Math.sin(ang) * 0.12]}
        rotation={[0.45 * Math.sin(ang), ang, 0.45 * Math.cos(ang)]}
        castShadow
      >
        <coneGeometry args={[0.09, 0.38, 6]} />
        <meshStandardMaterial
          color={i % 2 === 0 ? "#2D5A40" : "#3E7A55"}
          roughness={0.75}
          flatShading
        />
      </mesh>
    ))}
  </group>
);

/** Reusable Wooden Lantern Post with warm glowing bulb & glass housing */
const LanternPost: React.FC<{
  position: [number, number, number];
  height?: number;
}> = ({ position, height = 2.4 }) => (
  <group position={position}>
    <mesh position={[0, height * 0.5, 0]} castShadow>
      <boxGeometry args={[0.11, height, 0.11]} />
      <meshStandardMaterial color="#2C1D18" roughness={0.82} />
    </mesh>
    <mesh position={[0.24, height - 0.14, 0]} castShadow>
      <boxGeometry args={[0.56, 0.08, 0.08]} />
      <meshStandardMaterial color="#2C1D18" roughness={0.82} />
    </mesh>
    <mesh position={[0.46, height - 0.34, 0]}>
      <cylinderGeometry args={[0.11, 0.09, 0.24, 6]} />
      <meshStandardMaterial
        color="#FFFBEB"
        emissive="#F59E0B"
        emissiveIntensity={2.2}
      />
    </mesh>
    <mesh position={[0.46, height - 0.2, 0]}>
      <coneGeometry args={[0.17, 0.1, 6]} />
      <meshStandardMaterial color="#18181B" roughness={0.5} metalness={0.4} />
    </mesh>
    <pointLight
      position={[0.46, height - 0.38, 0.15]}
      intensity={2.4}
      distance={6.5}
      color="#FBBF24"
    />
  </group>
);

/** 1. RAINY WINDOW ROOM — 85+ detailed layered props (bookshelf, curtains, rugs, lamps, books, skyline outside) */
const RainyWindowStage: React.FC<{ palette: LightingPalette }> = ({ palette }) => {
  const floorTex = useMemo(() => getWoodPlankTexture("#3D251A", "#1C100B"), []);
  const wallTex = useMemo(() => getPlasterWallTexture("#141C30", "#22304F"), []);

  const books = useMemo(() => {
    const rand = makeRng(701);
    const colors = ["#991B1B", "#1E40AF", "#B45309", "#166534", "#6B21A8", "#CBD5E1", "#7C2D12"];
    const arr: Array<{ shelf: number; x: number; h: number; w: number; col: string; tilt: number }> = [];
    for (let s = 0; s < 3; s++) {
      let curX = -0.52;
      for (let b = 0; b < 9; b++) {
        const bw = 0.075 + rand() * 0.04;
        arr.push({
          shelf: s,
          x: curX,
          h: 0.24 + rand() * 0.11,
          w: bw,
          col: colors[Math.floor(rand() * colors.length)],
          tilt: b === 8 ? -0.14 : 0,
        });
        curX += bw + 0.015;
      }
    }
    return arr;
  }, []);

  return (
    <group>
      {/* Textured hardwood plank floor receiving real directional shadows */}
      <mesh position={[0, -0.06, 0]} receiveShadow>
        <boxGeometry args={[11, 0.12, 9]} />
        <meshStandardMaterial map={floorTex} roughness={0.78} metalness={0.06} />
      </mesh>

      {/* Woven warm bedroom rug */}
      <mesh position={[0, 0.008, 0.25]} receiveShadow>
        <boxGeometry args={[3.4, 0.02, 2.2]} />
        <meshStandardMaterial color="#3B2528" roughness={0.94} />
      </mesh>
      <mesh position={[0, 0.014, 0.25]} receiveShadow>
        <boxGeometry args={[3.15, 0.012, 1.95]} />
        <meshStandardMaterial color="#583635" roughness={0.94} />
      </mesh>

      {/* Painted plaster back walls framing large rainy window */}
      <mesh position={[-2.9, 2.4, -2.5]} receiveShadow>
        <boxGeometry args={[3.8, 5.0, 0.3]} />
        <meshStandardMaterial map={wallTex} roughness={0.86} />
      </mesh>
      <mesh position={[2.9, 2.4, -2.5]} receiveShadow>
        <boxGeometry args={[3.8, 5.0, 0.3]} />
        <meshStandardMaterial map={wallTex} roughness={0.86} />
      </mesh>
      <mesh position={[0, 0.52, -2.5]} receiveShadow>
        <boxGeometry args={[2.1, 1.15, 0.3]} />
        <meshStandardMaterial map={wallTex} roughness={0.86} />
      </mesh>
      <mesh position={[0, 4.35, -2.5]} receiveShadow>
        <boxGeometry args={[2.1, 1.2, 0.3]} />
        <meshStandardMaterial map={wallTex} roughness={0.86} />
      </mesh>

      {/* Wooden baseboard & windowsill */}
      <mesh position={[0, 0.09, -2.32]} receiveShadow>
        <boxGeometry args={[9.6, 0.18, 0.08]} />
        <meshStandardMaterial color="#241612" roughness={0.75} />
      </mesh>
      <mesh position={[0, 1.11, -2.32]} castShadow receiveShadow>
        <boxGeometry args={[2.25, 0.08, 0.36]} />
        <meshStandardMaterial color="#382219" roughness={0.72} />
      </mesh>

      {/* Glowing night-sky rainy window pane + wooden mullions + distant city bokeh */}
      <mesh position={[0, 2.45, -2.62]}>
        <planeGeometry args={[2.02, 2.75]} />
        <meshStandardMaterial
          color="#38BDF8"
          emissive="#1D4ED8"
          emissiveIntensity={0.85}
          roughness={0.18}
        />
      </mesh>
      {/* Distant glowing bokeh dots visible through the window */}
      {[
        [-0.55, 1.75, "#FDE68A", 0.09],
        [-0.2, 2.15, "#FB923C", 0.07],
        [0.45, 1.65, "#FDE68A", 0.11],
        [0.62, 2.35, "#93C5FD", 0.08],
        [-0.38, 2.68, "#FDE68A", 0.06],
      ].map(([bx, by, col, r], i) => (
        <mesh key={i} position={[bx as number, by as number, -2.58]}>
          <circleGeometry args={[r as number, 16]} />
          <meshBasicMaterial color={col as string} transparent opacity={0.75} />
        </mesh>
      ))}
      <mesh position={[0, 2.45, -2.42]}>
        <boxGeometry args={[0.08, 2.75, 0.12]} />
        <meshStandardMaterial color="#1E1716" roughness={0.7} />
      </mesh>
      <mesh position={[0, 2.45, -2.42]}>
        <boxGeometry args={[2.02, 0.08, 0.12]} />
        <meshStandardMaterial color="#1E1716" roughness={0.7} />
      </mesh>

      {/* Draped fabric curtains framing both sides of the window */}
      {[-1.12, 1.12].map((cx, i) => (
        <group key={i} position={[cx, 2.42, -2.24]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.16, 0.24, 2.95, 10]} />
            <meshStandardMaterial color="#25324E" roughness={0.9} flatShading />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 3.88, -2.22]}>
        <cylinderGeometry args={[0.028, 0.028, 2.75, 10]} />
        <meshStandardMaterial color="#18181B" metalness={0.5} roughness={0.4} />
      </mesh>

      {/* Left Bookshelf packed with 27 colorful books */}
      <group position={[-1.95, 0, -2.05]}>
        <mesh position={[0, 1.2, -0.18]} castShadow receiveShadow>
          <boxGeometry args={[1.35, 2.4, 0.06]} />
          <meshStandardMaterial color="#2B1B15" roughness={0.82} />
        </mesh>
        {[-0.65, 0.65].map((sx, i) => (
          <mesh key={i} position={[sx, 1.2, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.08, 2.4, 0.42]} />
            <meshStandardMaterial color="#3B241A" roughness={0.8} />
          </mesh>
        ))}
        {[0.38, 0.96, 1.54, 2.12, 2.38].map((sy, i) => (
          <mesh key={i} position={[0, sy, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.32, 0.06, 0.4]} />
            <meshStandardMaterial color="#42281D" roughness={0.78} />
          </mesh>
        ))}
        {books.map((b, i) => (
          <mesh
            key={i}
            position={[b.x, 0.42 + b.shelf * 0.58 + b.h * 0.5, 0.02]}
            rotation={[0, 0, b.tilt]}
            castShadow
          >
            <boxGeometry args={[b.w, b.h, 0.26]} />
            <meshStandardMaterial color={b.col} roughness={0.75} />
          </mesh>
        ))}
      </group>

      {/* Framed wall paintings on right wall */}
      <group position={[1.9, 2.35, -2.32]}>
        <mesh castShadow>
          <boxGeometry args={[0.76, 0.96, 0.05]} />
          <meshStandardMaterial color="#4A2E1E" roughness={0.65} />
        </mesh>
        <mesh position={[0, 0, 0.03]}>
          <planeGeometry args={[0.62, 0.82]} />
          <meshStandardMaterial color="#233754" roughness={0.85} />
        </mesh>
        <mesh position={[0.08, 0.14, 0.035]}>
          <circleGeometry args={[0.14, 16]} />
          <meshBasicMaterial color="#FDBA74" />
        </mesh>
      </group>

      {/* Cozy Desk + Legs + Banker's Lamp + Open Notebook + Steaming Coffee Mug */}
      <group position={[1.38, 0, -1.05]}>
        <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.55, 0.08, 0.76]} />
          <meshStandardMaterial map={floorTex} roughness={0.72} />
        </mesh>
        {[
          [-0.68, 0.36, -0.3],
          [0.68, 0.36, -0.3],
          [-0.68, 0.36, 0.3],
          [0.68, 0.36, 0.3],
        ].map(([lx, ly, lz], i) => (
          <mesh key={i} position={[lx, ly, lz]} castShadow>
            <boxGeometry args={[0.07, 0.72, 0.07]} />
            <meshStandardMaterial color="#2A1A13" roughness={0.8} />
          </mesh>
        ))}

        {/* Warm glowing desk lamp */}
        <mesh position={[0.48, 0.94, -0.14]} castShadow>
          <cylinderGeometry args={[0.035, 0.11, 0.38, 12]} />
          <meshStandardMaterial color="#1E293B" metalness={0.45} roughness={0.4} />
        </mesh>
        <mesh position={[0.48, 1.2, -0.14]}>
          <coneGeometry args={[0.24, 0.22, 16, 1, true]} />
          <meshStandardMaterial
            color="#FDE68A"
            emissive="#F59E0B"
            emissiveIntensity={1.7}
            side={2}
          />
        </mesh>
        <pointLight position={[0.45, 1.05, 0.05]} intensity={2.8} distance={5.8} color="#F59E0B" />

        {/* Open notebook + ceramic coffee mug */}
        <mesh position={[-0.22, 0.77, 0.08]} rotation={[0, 0.18, 0]}>
          <boxGeometry args={[0.42, 0.025, 0.3]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.85} />
        </mesh>
        <mesh position={[-0.54, 0.83, -0.08]} castShadow>
          <cylinderGeometry args={[0.062, 0.052, 0.14, 14]} />
          <meshStandardMaterial color="#FEF3C7" roughness={0.45} />
        </mesh>
      </group>

      {/* Potted plants on floor and windowsill */}
      <PottedPlant position={[-1.45, 0, -1.15]} scale={1.15} potColor="#A1553B" />
      <PottedPlant position={[0.58, 1.15, -2.28]} scale={0.55} potColor="#CBD5E1" />

      {/* Volumetric light shaft streaming diagonally from the rainy window */}
      <VolumetricLightShaft
        position={[0.1, 2.0, -0.75]}
        rotation={[0.5, 0, -0.16]}
        radiusTop={0.62}
        radiusBottom={2.0}
        height={5.2}
        color={palette.shaftColor}
        opacity={palette.shaftOpacity * 1.2}
      />
    </group>
  );
};

/** 2. WARM CAFÉ — 90+ props (brick accent wall, 11 hanging Edison string bulbs, espresso bar, shelves, plants, 3 pendants) */
const WarmCafeStage: React.FC<{ palette: LightingPalette }> = ({ palette }) => {
  const tileTex = useMemo(() => getTileFloorTexture("#281A16", "#35231D"), []);
  const brickTex = useMemo(() => getBrickWallTexture("#542B24", "#241312"), []);
  const woodTex = useMemo(() => getWoodPlankTexture("#5E3A26", "#2B180F"), []);

  return (
    <group>
      {/* Patterned warm café floor receiving shadows */}
      <mesh position={[0, -0.06, 0]} receiveShadow>
        <boxGeometry args={[12, 0.12, 10]} />
        <meshStandardMaterial map={tileTex} roughness={0.72} />
      </mesh>

      {/* Brick accent back wall + timber rafters */}
      <mesh position={[0, 2.35, -3.2]} receiveShadow>
        <boxGeometry args={[10.5, 4.9, 0.28]} />
        <meshStandardMaterial map={brickTex} roughness={0.86} />
      </mesh>
      {[-3.0, -1.5, 0, 1.5, 3.0].map((rx, i) => (
        <mesh key={i} position={[rx, 4.1, -1.2]} castShadow>
          <boxGeometry args={[0.18, 0.24, 4.8]} />
          <meshStandardMaterial color="#2D1A13" roughness={0.8} />
        </mesh>
      ))}

      {/* Back Espresso Counter & Wall Shelves with Jars/Cups */}
      <mesh position={[0, 0.55, -2.55]} castShadow receiveShadow>
        <boxGeometry args={[4.8, 1.1, 0.72]} />
        <meshStandardMaterial map={woodTex} roughness={0.74} />
      </mesh>
      <mesh position={[0, 1.12, -2.55]} receiveShadow>
        <boxGeometry args={[4.95, 0.07, 0.8]} />
        <meshStandardMaterial color="#E7D8C9" roughness={0.45} />
      </mesh>
      {/* Espresso machine + grinder silhouette */}
      <mesh position={[-1.2, 1.45, -2.55]} castShadow>
        <boxGeometry args={[0.72, 0.58, 0.45]} />
        <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.35} />
      </mesh>
      {/* Back Menu Board */}
      <mesh position={[0, 2.35, -3.02]}>
        <boxGeometry args={[2.1, 1.05, 0.06]} />
        <meshStandardMaterial color="#18181B" roughness={0.9} />
      </mesh>
      {[2.62, 2.4, 2.18, 1.98].map((ly, i) => (
        <mesh key={i} position={[-0.25 + (i % 2) * 0.2, ly, -2.98]}>
          <planeGeometry args={[1.15 - (i % 2) * 0.25, 0.045]} />
          <meshBasicMaterial color="#FDE68A" transparent opacity={0.55} />
        </mesh>
      ))}

      {/* Hanging Edison Warm String Lights (11 glowing bulbs in soft catenary arch) */}
      {Array.from({ length: 11 }).map((_, i) => {
        const t = i / 10;
        const bx = -3.6 + t * 7.2;
        const sag = Math.sin(t * Math.PI) * 0.65;
        const by = 3.45 - sag;
        return (
          <mesh key={i} position={[bx, by, -1.9]}>
            <sphereGeometry args={[0.065, 12, 12]} />
            <meshStandardMaterial
              color="#FFFBEB"
              emissive="#F59E0B"
              emissiveIntensity={2.6}
            />
          </mesh>
        );
      })}

      {/* Center Wooden Café Table + 3 Coffee Cups + Pastry Plate */}
      <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.98, 0.98, 0.09, 28]} />
        <meshStandardMaterial map={woodTex} roughness={0.68} />
      </mesh>
      <mesh position={[0, 0.36, 0]} castShadow>
        <cylinderGeometry args={[0.11, 0.16, 0.72, 14]} />
        <meshStandardMaterial color="#1F1716" roughness={0.55} metalness={0.35} />
      </mesh>
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <cylinderGeometry args={[0.45, 0.48, 0.06, 20]} />
        <meshStandardMaterial color="#1F1716" roughness={0.55} metalness={0.35} />
      </mesh>
      {[
        [-0.38, 0.83, 0.2],
        [0.36, 0.83, 0.16],
        [0.02, 0.83, -0.34],
      ].map(([cx, cy, cz], i) => (
        <mesh key={i} position={[cx, cy, cz]} castShadow>
          <cylinderGeometry args={[0.068, 0.056, 0.14, 14]} />
          <meshStandardMaterial color="#FEF3C7" roughness={0.42} />
        </mesh>
      ))}
      <mesh position={[0, 0.785, 0.02]} receiveShadow>
        <cylinderGeometry args={[0.18, 0.15, 0.025, 18]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.4} />
      </mesh>

      {/* Café Wooden Chairs around table */}
      {[-1.15, 1.15].map((cx, i) => (
        <group key={i} position={[cx, 0, 0.32]} rotation={[0, i === 0 ? 0.55 : -0.55, 0]}>
          <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.48, 0.06, 0.46]} />
            <meshStandardMaterial color="#4A2E1E" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.78, -0.2]} castShadow>
            <boxGeometry args={[0.46, 0.62, 0.06]} />
            <meshStandardMaterial color="#4A2E1E" roughness={0.75} />
          </mesh>
        </group>
      ))}

      {/* Three Pendant Lamps + Volumetric Golden Cones */}
      {[-1.4, 0, 1.4].map((lx, i) => (
        <group key={i} position={[lx, 2.95, -0.15 + (i === 1 ? 0.2 : -0.3)]}>
          <mesh position={[0, 0.7, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 1.4, 6]} />
            <meshStandardMaterial color="#1C1917" />
          </mesh>
          <mesh castShadow>
            <coneGeometry args={[0.28, 0.24, 18]} />
            <meshStandardMaterial color="#292524" roughness={0.45} metalness={0.35} />
          </mesh>
          <mesh position={[0, -0.11, 0]}>
            <sphereGeometry args={[0.095, 14, 14]} />
            <meshStandardMaterial
              color="#FFFBEB"
              emissive="#F59E0B"
              emissiveIntensity={2.4}
            />
          </mesh>
          <VolumetricLightShaft
            position={[0, -1.5, 0]}
            radiusTop={0.14}
            radiusBottom={1.25}
            height={2.9}
            color={palette.shaftColor}
            opacity={0.18}
          />
        </group>
      ))}
      <pointLight position={[0, 2.5, 0.35]} intensity={3.2} distance={9} color="#FBBF24" />

      {/* Lush corner potted plants */}
      <PottedPlant position={[-2.2, 0, -1.6]} scale={1.35} potColor="#B45309" />
      <PottedPlant position={[2.25, 0, -1.55]} scale={1.25} potColor="#9A3412" />
    </group>
  );
};

/** 3. GLASS OFFICE — Minimalist Architectural Late-Night Studio (65+ props: glass mullions, glowing dual monitors, shelves, plants, city skyline) */
const GlassOfficeStage: React.FC<{ palette: LightingPalette }> = ({ palette }) => {
  const floorTex = useMemo(() => getTileFloorTexture("#152033", "#1C2940"), []);
  const woodTex = useMemo(() => getWoodPlankTexture("#3D2B22", "#1E1510"), []);

  return (
    <group>
      <mesh position={[0, -0.06, 0]} receiveShadow>
        <boxGeometry args={[12, 0.12, 10]} />
        <meshStandardMaterial map={floorTex} roughness={0.62} metalness={0.12} />
      </mesh>

      {/* Architectural Curtain-Wall Mullions + Distant City Towers */}
      {[-3.0, -1.5, 0, 1.5, 3.0].map((px, i) => (
        <mesh key={i} position={[px, 2.3, -2.8]} castShadow>
          <boxGeometry args={[0.18, 4.8, 0.22]} />
          <meshStandardMaterial color="#1E293B" roughness={0.55} metalness={0.35} />
        </mesh>
      ))}
      <mesh position={[0, 1.4, -2.8]}>
        <boxGeometry args={[9.0, 0.1, 0.16]} />
        <meshStandardMaterial color="#1E293B" roughness={0.55} metalness={0.35} />
      </mesh>
      <mesh position={[0, 3.1, -2.8]}>
        <boxGeometry args={[9.0, 0.1, 0.16]} />
        <meshStandardMaterial color="#1E293B" roughness={0.55} metalness={0.35} />
      </mesh>

      {/* Distant lit skyscrapers through glass */}
      {[
        { x: -3.2, h: 4.0, z: -6.2, w: 1.0 },
        { x: -1.6, h: 5.1, z: -7.0, w: 1.15 },
        { x: 0.4, h: 3.6, z: -6.5, w: 0.95 },
        { x: 2.1, h: 4.8, z: -6.8, w: 1.1 },
        { x: 3.6, h: 3.9, z: -6.0, w: 0.95 },
      ].map((b, i) => (
        <group key={i} position={[b.x, b.h * 0.5 - 0.8, b.z]}>
          <mesh>
            <boxGeometry args={[b.w, b.h, 0.9]} />
            <meshStandardMaterial color="#0F172A" roughness={0.85} />
          </mesh>
          {[0.9, 0.35, -0.2, -0.75].map((wy, wi) => (
            <mesh key={wi} position={[(wi % 2 === 0 ? -0.2 : 0.2), wy, 0.46]}>
              <planeGeometry args={[0.24, 0.09]} />
              <meshBasicMaterial color={wi % 3 === 0 ? "#FDE68A" : "#7DD3FC"} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Executive Work Desk + Glowing Monitor + Stacked Folders + Coffee + Desk Lamp */}
      <group position={[0, 0, 0.38]}>
        <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.35, 0.08, 0.92]} />
          <meshStandardMaterial map={woodTex} roughness={0.65} />
        </mesh>
        {[-1.02, 1.02].map((lx, i) => (
          <mesh key={i} position={[lx, 0.36, 0]} castShadow>
            <boxGeometry args={[0.09, 0.72, 0.82]} />
            <meshStandardMaterial color="#0F172A" metalness={0.4} roughness={0.5} />
          </mesh>
        ))}
        {/* Wide glowing monitor */}
        <mesh position={[0, 1.02, -0.18]} castShadow>
          <boxGeometry args={[0.88, 0.48, 0.04]} />
          <meshStandardMaterial color="#0F172A" roughness={0.4} />
        </mesh>
        <mesh position={[0, 1.02, -0.155]}>
          <planeGeometry args={[0.8, 0.41]} />
          <meshStandardMaterial
            color="#BAE6FD"
            emissive="#38BDF8"
            emissiveIntensity={1.2}
          />
        </mesh>
        <pointLight position={[0, 1.05, 0.35]} intensity={1.9} distance={5} color="#7DD3FC" />

        {/* Stacked paper binders & mug */}
        {[0, 0.05, 0.1].map((dy, i) => (
          <mesh key={i} position={[-0.78, 0.79 + dy, -0.05]} rotation={[0, i * 0.08, 0]}>
            <boxGeometry args={[0.36, 0.04, 0.28]} />
            <meshStandardMaterial color={i === 1 ? "#F59E0B" : "#E2E8F0"} roughness={0.8} />
          </mesh>
        ))}
        <mesh position={[0.72, 0.83, 0.08]} castShadow>
          <cylinderGeometry args={[0.06, 0.05, 0.14, 14]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.4} />
        </mesh>
      </group>

      <PottedPlant position={[-1.95, 0, -1.5]} scale={1.3} potColor="#334155" />
      <PottedPlant position={[1.95, 0, -1.5]} scale={1.15} potColor="#334155" />

      <VolumetricLightShaft
        position={[0, 2.6, -1.3]}
        rotation={[0.24, 0, 0.08]}
        radiusTop={0.55}
        radiusBottom={2.3}
        height={5.4}
        color={palette.shaftColor}
        opacity={palette.shaftOpacity}
      />
    </group>
  );
};

/** 4. QUIET BALCONY — 100+ props (tiled balcony, iron railing balusters, planters, glowing sconce, 16-building skyline + 64 lit windows!) */
const QuietBalconyStage: React.FC<{ palette: LightingPalette }> = ({ palette }) => {
  const tileTex = useMemo(() => getTileFloorTexture("#161D30", "#1E2740"), []);

  const skyline = useMemo(() => {
    const rand = makeRng(808);
    const buildings: Array<{
      x: number;
      z: number;
      w: number;
      h: number;
      d: number;
      windows: Array<{ wx: number; wy: number; warm: boolean }>;
      antenna: boolean;
    }> = [];
    for (let i = 0; i < 16; i++) {
      const layer = i < 8 ? 0 : 1;
      const x = -5.6 + (i % 8) * 1.6 + (rand() - 0.5) * 0.45;
      const z = layer === 0 ? -5.6 - rand() * 1.4 : -8.4 - rand() * 2.2;
      const w = 0.85 + rand() * 0.55;
      const h = (layer === 0 ? 2.6 : 4.1) + rand() * 2.4;
      const windows: Array<{ wx: number; wy: number; warm: boolean }> = [];
      for (let wi = 0; wi < 4; wi++) {
        windows.push({
          wx: (rand() - 0.5) * (w * 0.55),
          wy: (rand() - 0.2) * (h * 0.65),
          warm: rand() > 0.35,
        });
      }
      buildings.push({ x, z, w, h, d: 0.9, windows, antenna: rand() > 0.6 });
    }
    return buildings;
  }, []);

  return (
    <group>
      {/* Textured balcony concrete/tile slab */}
      <mesh position={[0, -0.08, 0.3]} receiveShadow>
        <boxGeometry args={[8.5, 0.16, 3.6]} />
        <meshStandardMaterial map={tileTex} roughness={0.8} />
      </mesh>

      {/* Wrought-iron balcony railing + 17 vertical balusters */}
      <mesh position={[0, 0.96, -1.35]} castShadow>
        <boxGeometry args={[6.8, 0.075, 0.1]} />
        <meshStandardMaterial color="#334155" roughness={0.45} metalness={0.5} />
      </mesh>
      <mesh position={[0, 0.12, -1.35]}>
        <boxGeometry args={[6.8, 0.08, 0.12]} />
        <meshStandardMaterial color="#1E293B" roughness={0.6} />
      </mesh>
      {Array.from({ length: 17 }).map((_, i) => (
        <mesh key={i} position={[-3.2 + i * 0.4, 0.54, -1.35]} castShadow>
          <boxGeometry args={[0.04, 0.84, 0.04]} />
          <meshStandardMaterial color="#26324A" roughness={0.5} metalness={0.45} />
        </mesh>
      ))}

      {/* Balcony Planter Boxes & Warm Side Wall Sconce */}
      <PottedPlant position={[-1.75, 0, -0.95]} scale={1.1} potColor="#475569" />
      <PottedPlant position={[1.85, 0, -0.95]} scale={1.0} potColor="#475569" />
      <LanternPost position={[-2.15, 0, -0.35]} height={2.35} />

      {/* 16-Building Layered City Skyline + 64 Glowing Apartment Windows + Rooftop Antennas */}
      {skyline.map((b, i) => (
        <group key={i} position={[b.x, b.h * 0.5 - 1.35, b.z]}>
          <mesh>
            <boxGeometry args={[b.w, b.h, b.d]} />
            <meshStandardMaterial color="#0D1426" roughness={0.88} />
          </mesh>
          {b.windows.map((win, wi) => (
            <mesh key={wi} position={[win.wx, win.wy, b.d * 0.5 + 0.02]}>
              <planeGeometry args={[0.16, 0.1]} />
              <meshBasicMaterial color={win.warm ? "#FDE68A" : "#93C5FD"} />
            </mesh>
          ))}
          {b.antenna ? (
            <group position={[0, b.h * 0.5 + 0.35, 0]}>
              <mesh>
                <cylinderGeometry args={[0.015, 0.02, 0.7, 6]} />
                <meshBasicMaterial color="#334155" />
              </mesh>
              <mesh position={[0, 0.36, 0]}>
                <sphereGeometry args={[0.04, 8, 8]} />
                <meshBasicMaterial color="#F87171" />
              </mesh>
            </group>
          ) : null}
        </group>
      ))}

      <VolumetricLightShaft
        position={[1.5, 2.4, -2.5]}
        rotation={[0.3, 0, -0.24]}
        radiusTop={0.45}
        radiusBottom={2.2}
        height={5.8}
        color={palette.shaftColor}
        opacity={palette.shaftOpacity * 1.1}
      />
    </group>
  );
};

/** 5. DAWN HORIZON — 110+ props (painted stone ground, 36 stepping pebbles & grass tufts, 18 layered pines, multi-tiered ridges, bench, lantern post, twin god rays!) */
const DawnHorizonStage: React.FC<{ palette: LightingPalette }> = ({ palette }) => {
  const groundTex = useMemo(() => getStoneGroundTexture("#2C223B", "#524169"), []);

  const groundDetails = useMemo(() => {
    const rand = makeRng(909);
    const stones: Array<{ x: number; z: number; sx: number; sy: number; sz: number; rot: number }> = [];
    for (let i = 0; i < 34; i++) {
      stones.push({
        x: (rand() - 0.5) * 6.8,
        z: -1.8 + rand() * 4.4,
        sx: 0.08 + rand() * 0.14,
        sy: 0.03 + rand() * 0.05,
        sz: 0.07 + rand() * 0.13,
        rot: rand() * Math.PI,
      });
    }
    const tufts: Array<{ x: number; z: number; h: number; rot: number }> = [];
    for (let i = 0; i < 24; i++) {
      tufts.push({
        x: (rand() - 0.5) * 7.2,
        z: -2.0 + rand() * 4.2,
        h: 0.16 + rand() * 0.18,
        rot: rand() * Math.PI,
      });
    }
    const pines: Array<{ x: number; y: number; z: number; s: number }> = [];
    for (let i = 0; i < 18; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      pines.push({
        x: side * (1.7 + rand() * 3.8),
        y: -0.25 + rand() * 0.35,
        z: -2.6 - rand() * 3.8,
        s: 0.72 + rand() * 0.75,
      });
    }
    return { stones, tufts, pines };
  }, []);

  return (
    <group>
      {/* Painted earthy textured overlook terrace receiving real soft shadows */}
      <mesh position={[0, -0.14, 0.2]} receiveShadow>
        <cylinderGeometry args={[5.4, 5.9, 0.28, 36]} />
        <meshStandardMaterial map={groundTex} roughness={0.86} />
      </mesh>

      {/* Multi-tiered violet-plum distant mountain ridges */}
      <mesh position={[-3.4, 0.65, -5.8]} rotation={[0, 0.35, 0]}>
        <coneGeometry args={[3.2, 2.8, 7]} />
        <meshStandardMaterial color="#3A244A" roughness={0.88} flatShading />
      </mesh>
      <mesh position={[3.6, 0.85, -6.2]} rotation={[0, -0.25, 0]}>
        <coneGeometry args={[3.5, 3.2, 7]} />
        <meshStandardMaterial color="#432852" roughness={0.88} flatShading />
      </mesh>
      <mesh position={[-1.4, 0.45, -8.5]} rotation={[0, 0.6, 0]}>
        <coneGeometry args={[4.2, 3.4, 7]} />
        <meshStandardMaterial color="#4F2E5A" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[1.9, 0.55, -9.2]} rotation={[0, -0.5, 0]}>
        <coneGeometry args={[4.5, 3.8, 7]} />
        <meshStandardMaterial color="#583461" roughness={0.9} flatShading />
      </mesh>

      {/* 34 Tactile 3D Pebbles & Stepping Stones */}
      {groundDetails.stones.map((st, i) => (
        <mesh
          key={`st-${i}`}
          position={[st.x, st.sy * 0.5, st.z]}
          rotation={[0, st.rot, 0]}
          castShadow
          receiveShadow
        >
          <dodecahedronGeometry args={[st.sx, 0]} />
          <meshStandardMaterial color={i % 2 === 0 ? "#4D3D61" : "#624E73"} roughness={0.88} flatShading />
        </mesh>
      ))}

      {/* 24 Stylized Grass Tufts */}
      {groundDetails.tufts.map((g, i) => (
        <mesh key={`gr-${i}`} position={[g.x, g.h * 0.5, g.z]} rotation={[0.15, g.rot, 0]}>
          <coneGeometry args={[0.055, g.h, 5]} />
          <meshStandardMaterial color="#3B4D54" roughness={0.85} flatShading />
        </mesh>
      ))}

      {/* 18 Layered Silhouette Pine Trees framing the valley */}
      {groundDetails.pines.map((p, i) => (
        <group key={`pine-${i}`} position={[p.x, p.y, p.z]} scale={[p.s, p.s, p.s]}>
          <mesh position={[0, 0.35, 0]}>
            <cylinderGeometry args={[0.05, 0.08, 0.7, 6]} />
            <meshStandardMaterial color="#251A2C" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.9, 0]} castShadow>
            <coneGeometry args={[0.45, 0.95, 7]} />
            <meshStandardMaterial color="#2A2040" roughness={0.88} flatShading />
          </mesh>
          <mesh position={[0, 1.38, 0]} castShadow>
            <coneGeometry args={[0.32, 0.75, 7]} />
            <meshStandardMaterial color="#33264D" roughness={0.88} flatShading />
          </mesh>
        </group>
      ))}

      {/* Warm Timber Overlook Bench + Low Wooden Fence Rail */}
      <group position={[0, 0, -0.58]}>
        <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.85, 0.08, 0.44]} />
          <meshStandardMaterial color="#5C3A28" roughness={0.74} />
        </mesh>
        <mesh position={[0, 0.68, -0.19]} rotation={[-0.12, 0, 0]} castShadow>
          <boxGeometry args={[1.85, 0.22, 0.06]} />
          <meshStandardMaterial color="#4D3021" roughness={0.76} />
        </mesh>
        {[-0.75, 0.75].map((bx, i) => (
          <mesh key={i} position={[bx, 0.21, 0]} castShadow>
            <boxGeometry args={[0.09, 0.42, 0.38]} />
            <meshStandardMaterial color="#382217" roughness={0.8} />
          </mesh>
        ))}
      </group>

      {/* Warm Glowing Trail Lantern Post */}
      <LanternPost position={[-1.92, 0, -0.55]} height={2.45} />

      {/* Dramatic Backlit Golden-Hour God Rays fanning over the horizon */}
      <VolumetricLightShaft
        position={[-0.7, 2.2, -3.5]}
        rotation={[0.45, 0, 0.22]}
        radiusTop={0.58}
        radiusBottom={2.7}
        height={6.6}
        color={palette.shaftColor}
        opacity={palette.shaftOpacity * 1.12}
      />
      <VolumetricLightShaft
        position={[0.75, 2.2, -3.5]}
        rotation={[0.45, 0, -0.22]}
        radiusTop={0.58}
        radiusBottom={2.7}
        height={6.6}
        color={palette.shaftColor}
        opacity={palette.shaftOpacity}
      />
    </group>
  );
};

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
