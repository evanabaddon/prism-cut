import React from "react";
import type { DioramaCharacterSpec } from "./types";

/**
 * Original Prism Diorama Stylized Porcelain-Paper Figure
 * - Inspired by Monument Valley / lit miniature paper-theater sculptures (zero bean-head copying).
 * - Proper shoulder-pivoted arms (never detach or float), sculpted mantle, neck, smooth porcelain head,
 *   warm rim-lit cloak, and expressive posture/head choreography driven strictly by useCurrentFrame().
 */
export const DioramaFigure: React.FC<{
  spec: DioramaCharacterSpec;
  frame: number;
}> = ({ spec, frame }) => {
  const {
    x,
    y = 0,
    z,
    facingY = 0,
    coatColor,
    scarfColor = "#F59E0B",
    pose,
    mood,
    scale = 0.88,
  } = spec;

  const breath = Math.sin(frame * 0.06 + x * 1.7) * 0.015;
  const subtleSway = Math.sin(frame * 0.03 + z * 1.3) * 0.025;

  const isSeated = pose === "seated-slump" || pose === "laugh-chat";
  const isLaughing = pose === "laugh-chat";
  const isWeary = mood === "weary" || pose === "seated-slump";
  const isHopeful = mood === "hopeful" || pose === "reach-warmth";

  const headPitch = isWeary
    ? 0.24 + Math.sin(frame * 0.03) * 0.025
    : isHopeful
      ? -0.06 + Math.sin(frame * 0.025) * 0.025
      : isLaughing
        ? -0.04 + Math.sin(frame * 0.16 + x) * 0.06
        : 0.02;

  const headYaw =
    pose === "look-window"
      ? 0.25 + Math.sin(frame * 0.02) * 0.05
      : pose === "listen-close"
        ? -0.2
        : Math.sin(frame * 0.025 + x) * 0.06;

  const torsoLean = isWeary ? 0.15 : pose === "listen-close" ? 0.08 : 0.02;
  const baseElevation = isSeated ? -0.18 : 0;

  // Natural shoulder-pivoted arm angles (positive Z swings outward, negative X reaches forward)
  const leftArmX = isSeated ? -0.55 : isLaughing ? -0.35 : 0.06;
  const rightArmX =
    pose === "reach-warmth" ? -0.62 : isSeated ? -0.55 : isLaughing ? -0.45 : 0.06;

  const eyeScaleY = mood === "masked-smile" || isLaughing ? 0.38 : isWeary ? 0.55 : 0.92;

  return (
    <group
      position={[x, y + baseElevation, z]}
      rotation={[0, facingY + subtleSway, 0]}
      scale={[scale, scale, scale]}
    >
      {/* Grounded contact shadow disc */}
      <mesh position={[0, isSeated ? 0.19 : 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.34, 24]} />
        <meshBasicMaterial color="#04060D" transparent opacity={0.4} depthWrite={false} />
      </mesh>

      {/* Legs */}
      {!isSeated ? (
        <group>
          <mesh position={[-0.085, 0.28, 0]}>
            <cylinderGeometry args={[0.045, 0.038, 0.56, 12]} />
            <meshStandardMaterial color="#1E293B" roughness={0.8} metalness={0.05} />
          </mesh>
          <mesh position={[0.085, 0.28, 0]}>
            <cylinderGeometry args={[0.045, 0.038, 0.56, 12]} />
            <meshStandardMaterial color="#1E293B" roughness={0.8} metalness={0.05} />
          </mesh>
        </group>
      ) : null}

      {/* Upper body */}
      <group position={[0, 0.5 + breath, 0]} rotation={[torsoLean, 0, 0]}>
        {/* Sculpted smooth A-line architectural cloak */}
        <mesh position={[0, 0.36, 0]}>
          <cylinderGeometry args={[0.145, 0.29, 0.78, 20]} />
          <meshStandardMaterial
            color={coatColor}
            emissive={coatColor}
            emissiveIntensity={0.14}
            roughness={0.68}
            metalness={0.08}
          />
        </mesh>

        {/* Rounded shoulder mantle */}
        <mesh position={[0, 0.72, 0]} scale={[1.15, 0.65, 0.88]}>
          <sphereGeometry args={[0.165, 18, 12]} />
          <meshStandardMaterial
            color={coatColor}
            emissive={coatColor}
            emissiveIntensity={0.14}
            roughness={0.68}
          />
        </mesh>

        {/* Woven glowing scarf collar wrapped horizontally around neck + gentle draped tail */}
        <mesh position={[0, 0.80, 0.01]} rotation={[Math.PI / 2 + 0.08, 0, 0]}>
          <torusGeometry args={[0.135, 0.048, 12, 22]} />
          <meshStandardMaterial
            color={scarfColor}
            emissive={scarfColor}
            emissiveIntensity={isHopeful ? 0.35 : 0.16}
            roughness={0.58}
          />
        </mesh>
        <mesh
          position={[0.11, 0.58, 0.145]}
          rotation={[0.08, 0.15, -0.08 + Math.sin(frame * 0.05 + x) * 0.05]}
        >
          <boxGeometry args={[0.08, 0.32, 0.025]} />
          <meshStandardMaterial
            color={scarfColor}
            emissive={scarfColor}
            emissiveIntensity={0.18}
            roughness={0.6}
          />
        </mesh>

        {/* Left arm — properly pivoted at shoulder! */}
        <group position={[-0.185, 0.71, 0]} rotation={[leftArmX, 0, -0.14]}>
          <mesh position={[0, -0.2, 0]}>
            <capsuleGeometry args={[0.048, 0.3, 8, 12]} />
            <meshStandardMaterial
              color={coatColor}
              emissive={coatColor}
              emissiveIntensity={0.12}
              roughness={0.7}
            />
          </mesh>
          <mesh position={[0, -0.39, 0]}>
            <sphereGeometry args={[0.046, 10, 10]} />
            <meshStandardMaterial color="#F5E1CE" emissive="#7C5C44" emissiveIntensity={0.12} roughness={0.55} />
          </mesh>
        </group>

        {/* Right arm — properly pivoted at shoulder! */}
        <group position={[0.185, 0.71, 0]} rotation={[rightArmX, 0, 0.14]}>
          <mesh position={[0, -0.2, 0]}>
            <capsuleGeometry args={[0.048, 0.3, 8, 12]} />
            <meshStandardMaterial
              color={coatColor}
              emissive={coatColor}
              emissiveIntensity={0.12}
              roughness={0.7}
            />
          </mesh>
          <mesh position={[0, -0.39, 0]}>
            <sphereGeometry args={[0.046, 10, 10]} />
            <meshStandardMaterial color="#F5E1CE" emissive="#7C5C44" emissiveIntensity={0.12} roughness={0.55} />
          </mesh>
        </group>

        {/* Neck */}
        <mesh position={[0, 0.85, 0.01]}>
          <cylinderGeometry args={[0.045, 0.052, 0.12, 12]} />
          <meshStandardMaterial color="#EED6BE" emissive="#6E4E37" emissiveIntensity={0.12} roughness={0.58} />
        </mesh>

        {/* Sculpted Porcelain Head + Stylized Hair */}
        <group position={[0, 1.03, 0.01]} rotation={[headPitch, headYaw, 0]}>
          <mesh>
            <sphereGeometry args={[0.185, 22, 18]} />
            <meshStandardMaterial
              color="#F6E3CF"
              emissive="#7A5B44"
              emissiveIntensity={0.16}
              roughness={0.52}
              metalness={0.04}
            />
          </mesh>

          {/* Architectural stylized hair cap */}
          <mesh position={[0, 0.055, -0.025]} rotation={[-0.22, 0, 0]}>
            <sphereGeometry args={[0.196, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
            <meshStandardMaterial
              color="#1E1B2E"
              emissive="#151226"
              emissiveIntensity={0.2}
              roughness={0.68}
            />
          </mesh>

          {/* Subtle minimal eyes */}
          <mesh position={[-0.062, -0.01, 0.172]} scale={[1, eyeScaleY, 1]}>
            <sphereGeometry args={[0.018, 10, 10]} />
            <meshStandardMaterial color="#181825" roughness={0.35} />
          </mesh>
          <mesh position={[0.062, -0.01, 0.172]} scale={[1, eyeScaleY, 1]}>
            <sphereGeometry args={[0.018, 10, 10]} />
            <meshStandardMaterial color="#181825" roughness={0.35} />
          </mesh>

          {/* Subtle warm cheek blush on hopeful / masked-smile */}
          {mood === "hopeful" || mood === "masked-smile" ? (
            <>
              <mesh position={[-0.102, -0.045, 0.155]}>
                <circleGeometry args={[0.024, 12]} />
                <meshBasicMaterial
                  color="#FDBA74"
                  transparent
                  opacity={0.44}
                  depthWrite={false}
                />
              </mesh>
              <mesh position={[0.102, -0.045, 0.155]}>
                <circleGeometry args={[0.024, 12]} />
                <meshBasicMaterial
                  color="#FDBA74"
                  transparent
                  opacity={0.44}
                  depthWrite={false}
                />
              </mesh>
            </>
          ) : null}
        </group>
      </group>
    </group>
  );
};
