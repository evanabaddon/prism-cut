import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  CASEFILE_VISUAL_STYLES,
  type CasefileThemePalette,
} from "./CasefileThemes";
import type {
  EvidenceBoardSceneData,
  EvidenceIconId,
  PhotoDossierSceneData,
  RadarMapSceneData,
  RedactedDocSceneData,
  TimelineLogSceneData,
} from "./types";

/**
 * Hand-crafted monochrome/forensic SVG glyphs so evidence cards look sharp
 * and editorial with ZERO external images or AI image generation.
 */
export const EvidenceGlyph: React.FC<{
  icon?: EvidenceIconId;
  color: string;
  size: number;
}> = ({ icon = "document", color, size }) => {
  const stroke = color;
  switch (icon) {
    case "fingerprint":
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
          <path d="M20 48c0-10 5-22 12-22s12 12 12 22" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M14 44c0-15 8-28 18-28s18 13 18 28" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" opacity="0.72" />
          <path d="M26 52c0-7 2.5-15 6-15s6 8 6 15" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M32 42v12" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M18 22c4-6 9-10 14-10s10 4 14 10" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" opacity="0.5" />
        </svg>
      );
    case "person":
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
          <circle cx="32" cy="22" r="10" stroke={stroke} strokeWidth="2.6" />
          <path d="M14 54c2-11 9-17 18-17s16 6 18 17" stroke={stroke} strokeWidth="2.6" strokeLinecap="round" />
          <line x1="12" y1="12" x2="20" y2="12" stroke={stroke} strokeWidth="2" opacity="0.5" />
          <line x1="12" y1="12" x2="12" y2="20" stroke={stroke} strokeWidth="2" opacity="0.5" />
          <line x1="52" y1="12" x2="44" y2="12" stroke={stroke} strokeWidth="2" opacity="0.5" />
          <line x1="52" y1="12" x2="52" y2="20" stroke={stroke} strokeWidth="2" opacity="0.5" />
        </svg>
      );
    case "building":
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
          <rect x="16" y="12" width="32" height="42" rx="2" stroke={stroke} strokeWidth="2.4" />
          <rect x="23" y="20" width="6" height="6" fill={stroke} opacity="0.75" />
          <rect x="35" y="20" width="6" height="6" fill={stroke} opacity="0.75" />
          <rect x="23" y="31" width="6" height="6" fill={stroke} opacity="0.55" />
          <rect x="35" y="31" width="6" height="6" fill={stroke} opacity="0.85" />
          <rect x="28" y="43" width="8" height="11" stroke={stroke} strokeWidth="2.2" />
        </svg>
      );
    case "signal":
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
          <circle cx="32" cy="34" r="5" fill={stroke} />
          <path d="M21 24a15 15 0 0 0 0 20M43 24a15 15 0 0 1 0 20" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M13 17a26 26 0 0 0 0 34M51 17a26 26 0 0 1 0 34" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" opacity="0.55" />
        </svg>
      );
    case "location":
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
          <path d="M32 54s16-14 16-26a16 16 0 1 0-32 0c0 12 16 26 16 26Z" stroke={stroke} strokeWidth="2.6" />
          <circle cx="32" cy="28" r="5.5" fill={stroke} />
        </svg>
      );
    case "clock":
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
          <circle cx="32" cy="32" r="20" stroke={stroke} strokeWidth="2.6" />
          <path d="M32 19v13l9 6" stroke={stroke} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "vault":
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
          <rect x="12" y="14" width="40" height="36" rx="4" stroke={stroke} strokeWidth="2.5" />
          <circle cx="32" cy="32" r="9" stroke={stroke} strokeWidth="2.4" />
          <line x1="32" y1="23" x2="32" y2="41" stroke={stroke} strokeWidth="2" />
          <line x1="23" y1="32" x2="41" y2="32" stroke={stroke} strokeWidth="2" />
        </svg>
      );
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
          <path d="M18 10h20l10 10v34H18V10Z" stroke={stroke} strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M38 10v10h10" stroke={stroke} strokeWidth="2.2" />
          <line x1="24" y1="28" x2="42" y2="28" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
          <line x1="24" y1="36" x2="38" y2="36" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
          <line x1="24" y1="44" x2="34" y2="44" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" opacity="0.5" />
        </svg>
      );
  }
};

/**
 * Shared atmospheric dark-room backdrop: subtle blueprint grid + moving warm flashlight beam.
 */
export const NoirBackdrop: React.FC<{
  frame: number;
  theme?: CasefileThemePalette;
  accent: string;
  secondary: string;
}> = ({ frame, theme = CASEFILE_VISUAL_STYLES["noir-crime"], accent, secondary }) => {
  const beamX = 50 + Math.sin(frame * 0.025) * 14;
  const beamY = 38 + Math.cos(frame * 0.019) * 8;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: theme.bgBase,
        backgroundImage: `
          radial-gradient(circle at ${beamX}% ${beamY}%, ${theme.beamPrimary} 0%, ${theme.beamSecondary} 32%, rgba(8, 10, 15, 0) 68%),
          linear-gradient(${theme.gridColor} 1px, transparent 1px),
          linear-gradient(90deg, ${theme.gridColor} 1px, transparent 1px)
        `,
        backgroundSize: "100% 100%, 44px 44px, 44px 44px",
      }}
    >
      {/* Subtle directional warm rim glow at top corner */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(ellipse 75% 45% at 22% 14%, ${secondary}18 0%, transparent 65%), radial-gradient(ellipse 60% 40% at 82% 28%, ${accent}18 0%, transparent 62%)`,
        }}
      />
    </AbsoluteFill>
  );
};

/**
 * SCENE 1: 2.5D Red-String Evidence Board (Cork/Slate Pinboard + Animated Yarn Links + Camera Glide)
 */
export const EvidenceBoardScene: React.FC<{
  data: EvidenceBoardSceneData;
  theme?: CasefileThemePalette;
  accent: string;
  secondary: string;
  durationInFrames: number;
  /** Optional frozen frame override for <Still> covers so all cards & red yarn appear fully drawn at frame 0. */
  staticFrame?: number;
}> = ({ data, theme = CASEFILE_VISUAL_STYLES["noir-crime"], accent, secondary, durationInFrames, staticFrame }) => {
  const liveFrame = useCurrentFrame();
  const frame = staticFrame ?? liveFrame;
  const { width, height, fps } = useVideoConfig();
  const isLandscape = width > height;
  const s = isLandscape ? height / 720 : width / 720;
  const progress = Math.min(1, frame / Math.max(1, durationInFrames));
  const ease = Easing.bezier(0.37, 0, 0.63, 1)(progress);

  // Subtle 2.5D documentary camera pan & tilt across the board
  const camScale = interpolate(ease, [0, 1], [1.02, 1.09]);
  const camX = interpolate(ease, [0, 1], [18 * s, -22 * s]);
  const camY = interpolate(ease, [0, 1], [10 * s, -14 * s]);
  const camRotY = interpolate(ease, [0, 1], [-4.5, 4.5]);
  const camRotX = interpolate(ease, [0, 1], [3.5, 1.2]);

  // Board occupies the clean center documentary stage (safe from top HUD & bottom captions)
  const boardW = isLandscape ? width * 0.88 : width * 0.92;
  const boardH = isLandscape ? height * 0.68 : height * 0.56;
  const cardById = new Map(data.cards.map((c) => [c.id, c]));

  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center" }}>
      <NoirBackdrop frame={frame} theme={theme} accent={accent} secondary={secondary} />

      {data.heading ? (
        <div
          style={{
            marginTop: Math.round((isLandscape ? 54 : 112) * s),
            padding: `${Math.round(6 * s)}px ${Math.round(16 * s)}px`,
            borderLeft: `${Math.max(3, Math.round(3 * s))}px solid ${accent}`,
            background: "rgba(15, 18, 26, 0.78)",
            color: "#F3EAD8",
            fontFamily: "'Consolas', 'Courier New', monospace",
            fontSize: Math.round(17 * s),
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            zIndex: 10,
          }}
        >
          {data.heading}
        </div>
      ) : null}

      <div
        style={{
          position: "relative",
          width: boardW,
          height: boardH,
          marginTop: Math.round((data.heading ? (isLandscape ? 14 : 20) : (isLandscape ? 66 : 128)) * s),
          perspective: `${Math.round(1350 * s)}px`,
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: Math.round(16 * s),
            background:
              "radial-gradient(circle at 50% 42%, #1C1917 0%, #111013 78%, #0B0A0D 100%)",
            border: `${Math.max(2, Math.round(2 * s))}px solid rgba(243, 234, 216, 0.14)`,
            boxShadow: `0 ${Math.round(28 * s)}px ${Math.round(64 * s)}px rgba(0,0,0,0.78), inset 0 0 ${Math.round(80 * s)}px rgba(0,0,0,0.65)`,
            transform: `translate3d(${camX}px, ${camY}px, 0) scale(${camScale}) rotateX(${camRotX}deg) rotateY(${camRotY}deg)`,
            transformStyle: "preserve-3d",
            overflow: "hidden",
          }}
        >
          {/* Subtle corkboard dot texture */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              backgroundImage:
                "radial-gradient(rgba(243, 234, 216, 0.08) 1px, transparent 1px)",
              backgroundSize: `${Math.round(18 * s)}px ${Math.round(18 * s)}px`,
              opacity: 0.55,
            }}
          />

          {/* Evidence Cards */}
          {data.cards.map((card, idx) => {
            const enterDelay = idx * 10;
            const pop = spring({
              frame: Math.max(0, frame - enterDelay),
              fps,
              config: { damping: 16, stiffness: 130 },
            });
            const cardW = Math.round(212 * s);
            const px = (card.x / 100) * boardW;
            const py = (card.y / 100) * boardH;
            const rot = card.rotate ?? (idx % 2 === 0 ? -4 : 3.5);

            return (
              <div
                key={card.id}
                style={{
                  position: "absolute",
                  left: px - cardW / 2,
                  top: py - Math.round(78 * s),
                  width: cardW,
                  padding: `${Math.round(12 * s)}px ${Math.round(12 * s)}px ${Math.round(14 * s)}px`,
                  borderRadius: Math.round(6 * s),
                  background: card.highlight ? "#FAF3E0" : "#EFE6D4",
                  border: card.highlight
                    ? `${Math.max(2, Math.round(2.5 * s))}px solid ${accent}`
                    : "1px solid rgba(30,25,20,0.22)",
                  boxShadow: card.highlight
                    ? `0 ${Math.round(18 * s)}px ${Math.round(34 * s)}px rgba(0,0,0,0.72), 0 0 ${Math.round(24 * s)}px ${accent}55`
                    : `0 ${Math.round(16 * s)}px ${Math.round(28 * s)}px rgba(0,0,0,0.68)`,
                  transform: `scale(${0.86 + pop * 0.14}) rotate(${rot}deg)`,
                  opacity: pop,
                }}
              >
                {/* Masking Tape Strip */}
                <div
                  style={{
                    position: "absolute",
                    top: -Math.round(9 * s),
                    left: "50%",
                    transform: "translateX(-50%) rotate(-2deg)",
                    width: Math.round(58 * s),
                    height: Math.round(16 * s),
                    background: "rgba(229, 213, 174, 0.58)",
                    borderRadius: 2,
                  }}
                />

                {/* Visual Frame (Local Photo OR Crisp Forensic Glyph) */}
                <div
                  style={{
                    height: Math.round(98 * s),
                    borderRadius: Math.round(4 * s),
                    background: card.highlight
                      ? "linear-gradient(145deg, #1E1316 0%, #120E12 100%)"
                      : "linear-gradient(145deg, #171B22 0%, #0E1117 100%)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden",
                    position: "relative",
                  }}
                >
                  {card.imageSrc ? (
                    <Img
                      src={staticFile(card.imageSrc)}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        filter: "contrast(1.12) saturate(0.72)",
                      }}
                    />
                  ) : (
                    <EvidenceGlyph
                      icon={card.icon}
                      color={card.highlight ? secondary : "#E5DCC8"}
                      size={Math.round(54 * s)}
                    />
                  )}
                  {card.tag ? (
                    <div
                      style={{
                        position: "absolute",
                        bottom: Math.round(6 * s),
                        right: Math.round(6 * s),
                        padding: `${Math.round(2 * s)}px ${Math.round(7 * s)}px`,
                        borderRadius: Math.round(3 * s),
                        background: card.highlight ? accent : "rgba(10,12,18,0.85)",
                        color: "#FFFFFF",
                        fontFamily: "'Consolas', monospace",
                        fontSize: Math.round(11 * s),
                        fontWeight: 700,
                      }}
                    >
                      {card.tag}
                    </div>
                  ) : null}
                </div>

                {/* Archival Label */}
                <div
                  style={{
                    marginTop: Math.round(9 * s),
                    color: "#171412",
                    fontFamily: "'Georgia', serif",
                    fontSize: Math.round(16 * s),
                    fontWeight: 700,
                    lineHeight: 1.2,
                  }}
                >
                  {card.label}
                </div>
                {card.caption ? (
                  <div
                    style={{
                      marginTop: Math.round(4 * s),
                      color: "#4A4239",
                      fontFamily: "'Segoe UI', sans-serif",
                      fontSize: Math.round(12 * s),
                      fontWeight: 500,
                      lineHeight: 1.3,
                    }}
                  >
                    {card.caption}
                  </div>
                ) : null}
              </div>
            );
          })}

          {/* Animated SVG Red Yarn Strings + Brass/Red Pushpins */}
          <svg
            width={boardW}
            height={boardH}
            viewBox={`0 0 ${boardW} ${boardH}`}
            style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
          >
            <defs>
              <filter id="yarnShadow" filterUnits="userSpaceOnUse" x="0" y="0" width={boardW} height={boardH}>
                <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#000000" floodOpacity="0.65" />
              </filter>
            </defs>

            {data.links.map(([fromId, toId], idx) => {
              const a = cardById.get(fromId);
              const b = cardById.get(toId);
              if (!a || !b) return null;
              const x1 = (a.x / 100) * boardW;
              const y1 = (a.y / 100) * boardH - 64 * s;
              const x2 = (b.x / 100) * boardW;
              const y2 = (b.y / 100) * boardH - 64 * s;
              const mx = (x1 + x2) / 2 + (Math.abs(x2 - x1) < 12 * s ? 18 * s : 0);
              const my = (y1 + y2) / 2 + 28 * s; // natural gravity droop
              const approxLen = Math.hypot(x2 - x1, y2 - y1) * 1.25;
              const drawStart = 14 + idx * 14;
              const drawProg = interpolate(frame, [drawStart, drawStart + 26], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.bezier(0.22, 1, 0.36, 1),
              });
              return (
                <path
                  key={`${fromId}-${toId}`}
                  d={`M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`}
                  fill="none"
                  stroke={accent}
                  strokeWidth={Math.max(2.5, 3.2 * s)}
                  strokeLinecap="round"
                  strokeDasharray={approxLen}
                  strokeDashoffset={approxLen * (1 - drawProg)}
                  filter="url(#yarnShadow)"
                />
              );
            })}

            {/* Red Pushpins seated atop each card */}
            {data.cards.map((card, idx) => {
              const cx = (card.x / 100) * boardW;
              const cy = (card.y / 100) * boardH - 64 * s;
              const pop = spring({
                frame: Math.max(0, frame - idx * 10 - 4),
                fps,
                config: { damping: 14, stiffness: 180 },
              });
              return (
                <g key={`pin-${card.id}`} opacity={pop}>
                  <circle cx={cx + 2 * s} cy={cy + 3 * s} r={7.5 * s} fill="rgba(0,0,0,0.55)" />
                  <circle cx={cx} cy={cy} r={7.5 * s} fill={accent} stroke="#7F1D1D" strokeWidth={1.5 * s} />
                  <circle cx={cx - 2 * s} cy={cy - 2 * s} r={2.3 * s} fill="rgba(255,255,255,0.68)" />
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </AbsoluteFill>
  );
};
/**
 * SCENE 2: 2.5D Redacted Document Reveal (Un-Redact Black Censor Bars + Highlighter Sweep + Ink Stamp)
 */
export const RedactedDocScene: React.FC<{
  data: RedactedDocSceneData;
  theme?: CasefileThemePalette;
  accent: string;
  secondary: string;
  durationInFrames: number;
}> = ({ data, theme = CASEFILE_VISUAL_STYLES["noir-crime"], accent, secondary, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const isLandscape = width > height;
  const s = isLandscape ? height / 720 : width / 720;
  const progress = Math.min(1, frame / Math.max(1, durationInFrames));
  const ease = Easing.bezier(0.37, 0, 0.63, 1)(progress);

  // Subtle camera push-in toward the paper dossier
  const scale = interpolate(ease, [0, 1], [0.97, 1.05]);
  const rotX = interpolate(ease, [0, 1], [6, 2.5]);
  const rotY = interpolate(ease, [0, 1], [4, -3]);
  const rotZ = interpolate(ease, [0, 1], [-2.2, -0.6]);

  // Stamp slams down around 68% through the scene
  const stampStart = Math.round(durationInFrames * 0.62);
  const stampProg = spring({
    frame: Math.max(0, frame - stampStart),
    fps,
    config: { damping: 12, stiffness: 220 },
  });
  const stampShake =
    data.stamp && frame >= stampStart && frame < stampStart + 8
      ? Math.sin((frame - stampStart) * 2.4) * 4 * s * (1 - (frame - stampStart) / 8)
      : 0;

  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center" }}>
      <NoirBackdrop frame={frame} theme={theme} accent={accent} secondary={secondary} />

      <div
        style={{
          marginTop: Math.round((isLandscape ? 78 : 176) * s),
          width: Math.round((isLandscape ? 840 : 590) * s),
          perspective: `${Math.round(1400 * s)}px`,
        }}
      >
        <div
          style={{
            position: "relative",
            padding: `${Math.round(34 * s)}px ${Math.round(34 * s)}px ${Math.round(78 * s)}px`,
            borderRadius: Math.round(6 * s),
            background: "linear-gradient(165deg, #F6EFE0 0%, #EAE0CA 65%, #DFD2B6 100%)",
            boxShadow: `0 ${Math.round(32 * s)}px ${Math.round(70 * s)}px rgba(0,0,0,0.82), inset 0 0 ${Math.round(40 * s)}px rgba(92, 68, 36, 0.16)`,
            border: "1px solid rgba(110, 90, 62, 0.35)",
            transform: `translateX(${stampShake}px) scale(${scale}) rotateX(${rotX}deg) rotateY(${rotY}deg) rotateZ(${rotZ}deg)`,
          }}
        >
          {/* Paper Folder Tab */}
          <div
            style={{
              position: "absolute",
              top: -Math.round(24 * s),
              left: Math.round(28 * s),
              padding: `${Math.round(5 * s)}px ${Math.round(18 * s)}px`,
              borderRadius: `${Math.round(6 * s)}px ${Math.round(6 * s)}px 0 0`,
              background: "#DFD2B6",
              borderTop: "1px solid rgba(110,90,62,0.35)",
              borderLeft: "1px solid rgba(110,90,62,0.35)",
              borderRight: "1px solid rgba(110,90,62,0.35)",
              color: "#43382B",
              fontFamily: "'Consolas', 'Courier New', monospace",
              fontSize: Math.round(13 * s),
              fontWeight: 700,
              letterSpacing: "0.08em",
            }}
          >
            {data.docRef}
          </div>

          {/* Header Strip */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              paddingBottom: Math.round(14 * s),
              borderBottom: `${Math.max(2, Math.round(2 * s))}px solid #262019`,
              marginBottom: Math.round(22 * s),
            }}
          >
            <div
              style={{
                color: "#1B1611",
                fontFamily: "'Georgia', serif",
                fontSize: Math.round(25 * s),
                fontWeight: 800,
                lineHeight: 1.2,
                maxWidth: "74%",
              }}
            >
              {data.subject}
            </div>
            {data.dateLabel ? (
              <div
                style={{
                  color: "#6B5B47",
                  fontFamily: "'Consolas', monospace",
                  fontSize: Math.round(13 * s),
                  fontWeight: 700,
                }}
              >
                {data.dateLabel}
              </div>
            ) : null}
          </div>

          {/* Document Lines with Animated Un-Redact or Highlighter Sweep */}
          <div style={{ display: "flex", flexDirection: "column", gap: Math.round(18 * s) }}>
            {data.lines.map((line, idx) => {
              const revealStart = 12 + idx * 24;
              const revealProg = interpolate(frame, [revealStart, revealStart + 22], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.bezier(0.22, 1, 0.36, 1),
              });
              const mode = line.mode ?? (idx % 2 === 0 ? "unredact" : "highlight");

              return (
                <div
                  key={idx}
                  style={{
                    color: "#221C16",
                    fontFamily: "'Consolas', 'Courier New', monospace",
                    fontSize: Math.round(19 * s),
                    lineHeight: 1.55,
                    fontWeight: 500,
                  }}
                >
                  {line.before ? <span>{line.before} </span> : null}
                  <span
                    style={{
                      position: "relative",
                      display: "inline-block",
                      padding: `0 ${Math.round(6 * s)}px`,
                      fontWeight: 800,
                      color: mode === "highlight" ? "#16110D" : "#FFFFFF",
                    }}
                  >
                    {/* Highlighter or Revealed Dark Backing */}
                    <span
                      style={{
                        position: "absolute",
                        inset: 0,
                        background: mode === "highlight" ? `${secondary}99` : accent,
                        transformOrigin: "left center",
                        transform: `scaleX(${revealProg})`,
                        borderRadius: Math.round(2 * s),
                        zIndex: 0,
                      }}
                    />
                    <span style={{ position: "relative", zIndex: 1 }}>{line.focus}</span>

                    {/* Peeling Black Censor Ink Bar for unredact mode */}
                    {mode === "unredact" ? (
                      <span
                        style={{
                          position: "absolute",
                          inset: 0,
                          background: "#12100E",
                          transformOrigin: "right center",
                          transform: `scaleX(${1 - revealProg})`,
                          borderRadius: Math.round(2 * s),
                          zIndex: 2,
                        }}
                      />
                    ) : null}
                  </span>
                  {line.after ? <span> {line.after}</span> : null}
                </div>
              );
            })}
          </div>

          {/* Translucent Ink Stamp */}
          {data.stamp && frame >= stampStart ? (
            <div
              style={{
                position: "absolute",
                right: Math.round(28 * s),
                bottom: Math.round(24 * s),
                padding: `${Math.round(7 * s)}px ${Math.round(18 * s)}px`,
                border: `${Math.max(3, Math.round(3.5 * s))}px solid ${accent}`,
                borderRadius: Math.round(6 * s),
                color: accent,
                fontFamily: "'Impact', 'Segoe UI', sans-serif",
                fontSize: Math.round(26 * s),
                fontWeight: 900,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                opacity: stampProg * 0.84,
                transform: `rotate(-11deg) scale(${interpolate(stampProg, [0, 1], [1.75, 1])})`,
              }}
            >
              {data.stamp}
            </div>
          ) : null}
        </div>
      </div>
    </AbsoluteFill>
  );
};
/**
 * SCENE 3: Dark Tactical Radar & Coordinate Map (Concentric Sweep + Pulsing Crimson Pins + Dashed Route)
 */
export const RadarMapScene: React.FC<{
  data: RadarMapSceneData;
  theme?: CasefileThemePalette;
  accent: string;
  secondary: string;
  durationInFrames: number;
}> = ({ data, theme = CASEFILE_VISUAL_STYLES["noir-crime"], accent, secondary, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const isLandscape = width > height;
  const s = isLandscape ? height / 720 : width / 720;
  const progress = Math.min(1, frame / Math.max(1, durationInFrames));
  const ease = Easing.bezier(0.37, 0, 0.63, 1)(progress);

  const mapW = isLandscape ? width * 0.86 : width * 0.9;
  const mapH = isLandscape ? height * 0.66 : height * 0.54;
  const sweepDeg = (frame * 2.4) % 360;
  const mapScale = interpolate(ease, [0, 1], [1.0, 1.08]);
  const pinById = new Map(data.pins.map((p) => [p.id, p]));

  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center" }}>
      <NoirBackdrop frame={frame} theme={theme} accent={accent} secondary={secondary} />

      {/* Top Region & Coordinate Readout */}
      <div
        style={{
          marginTop: Math.round((isLandscape ? 54 : 112) * s),
          width: mapW,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: `${Math.round(8 * s)}px ${Math.round(14 * s)}px`,
          background: "rgba(12, 16, 24, 0.85)",
          borderLeft: `${Math.max(3, Math.round(3 * s))}px solid ${accent}`,
          fontFamily: "'Consolas', monospace",
          zIndex: 10,
        }}
      >
        <span style={{ color: "#F3EAD8", fontSize: Math.round(16 * s), fontWeight: 700, letterSpacing: "0.06em" }}>
          {data.regionLabel}
        </span>
        {data.coordsReadout ? (
          <span style={{ color: secondary, fontSize: Math.round(14 * s), fontWeight: 600 }}>
            {data.coordsReadout}
          </span>
        ) : null}
      </div>

      {/* Tactical Dark Map Box */}
      <div
        style={{
          position: "relative",
          width: mapW,
          height: mapH,
          marginTop: Math.round(16 * s),
          borderRadius: Math.round(14 * s),
          background: "radial-gradient(circle at 50% 50%, #101A28 0%, #090E17 72%, #06090F 100%)",
          border: `1px solid ${secondary}33`,
          boxShadow: `0 ${Math.round(28 * s)}px ${Math.round(60 * s)}px rgba(0,0,0,0.8)`,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            transform: `scale(${mapScale})`,
            transformOrigin: "50% 48%",
          }}
        >
          {/* Lat/Long Tactical Grid + Concentric Radar Rings + Rotating Sweep */}
          <svg width={mapW} height={mapH} viewBox={`0 0 ${mapW} ${mapH}`} style={{ position: "absolute", inset: 0 }}>
            {/* Grid lines */}
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <line
                key={`v-${i}`}
                x1={(mapW / 7) * i}
                y1={0}
                x2={(mapW / 7) * i}
                y2={mapH}
                stroke="rgba(148, 163, 184, 0.09)"
                strokeWidth="1"
              />
            ))}
            {[1, 2, 3, 4, 5].map((i) => (
              <line
                key={`h-${i}`}
                x1={0}
                y1={(mapH / 6) * i}
                x2={mapW}
                y2={(mapH / 6) * i}
                stroke="rgba(148, 163, 184, 0.09)"
                strokeWidth="1"
              />
            ))}

            {/* Abstract Topographic Contour Curves */}
            <path
              d={`M ${mapW * 0.06} ${mapH * 0.25} C ${mapW * 0.28} ${mapH * 0.14}, ${mapW * 0.56} ${mapH * 0.34}, ${mapW * 0.94} ${mapH * 0.22}`}
              fill="none"
              stroke="rgba(243, 234, 216, 0.09)"
              strokeWidth={1.5 * s}
            />
            <path
              d={`M ${mapW * 0.05} ${mapH * 0.72} C ${mapW * 0.35} ${mapH * 0.56}, ${mapW * 0.62} ${mapH * 0.84}, ${mapW * 0.95} ${mapH * 0.66}`}
              fill="none"
              stroke="rgba(243, 234, 216, 0.08)"
              strokeWidth={1.5 * s}
            />

            {/* Concentric Radar Rings */}
            {[0.14, 0.27, 0.4].map((r, i) => (
              <circle
                key={i}
                cx={mapW * 0.5}
                cy={mapH * 0.5}
                r={mapW * r}
                fill="none"
                stroke={`${secondary}26`}
                strokeDasharray={i === 1 ? "6 6" : undefined}
                strokeWidth={1.2 * s}
              />
            ))}

            {/* Rotating Radar Sweep Wedge */}
            <g transform={`rotate(${sweepDeg} ${mapW * 0.5} ${mapH * 0.5})`}>
              <line
                x1={mapW * 0.5}
                y1={mapH * 0.5}
                x2={mapW * 0.5}
                y2={mapH * 0.5 - mapW * 0.42}
                stroke={`${accent}AA`}
                strokeWidth={2 * s}
              />
            </g>

            {/* Animated Routes Between Pins */}
            {(data.routes ?? []).map(([fromId, toId], idx) => {
              const a = pinById.get(fromId);
              const b = pinById.get(toId);
              if (!a || !b) return null;
              const x1 = (a.x / 100) * mapW;
              const y1 = (a.y / 100) * mapH;
              const x2 = (b.x / 100) * mapW;
              const y2 = (b.y / 100) * mapH;
              const mx = (x1 + x2) / 2;
              const my = (y1 + y2) / 2 - 40 * s;
              const len = Math.hypot(x2 - x1, y2 - y1) * 1.25;
              const prog = interpolate(frame, [14 + idx * 14, 42 + idx * 14], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.bezier(0.22, 1, 0.36, 1),
              });
              return (
                <path
                  key={`${fromId}-${toId}`}
                  d={`M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`}
                  fill="none"
                  stroke={accent}
                  strokeWidth={2.8 * s}
                  strokeDasharray="10 7"
                  strokeDashoffset={len * (1 - prog)}
                />
              );
            })}

            {/* Pulsing Target Pins */}
            {data.pins.map((pin, idx) => {
              const cx = (pin.x / 100) * mapW;
              const cy = (pin.y / 100) * mapH;
              const pop = spring({
                frame: Math.max(0, frame - idx * 12),
                fps,
                config: { damping: 14, stiffness: 160 },
              });
              const pulse = ((frame + idx * 18) % 45) / 45;
              const pinCol = pin.primary ? accent : secondary;
              return (
                <g key={pin.id} opacity={pop}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={(10 + pulse * 26) * s}
                    fill="none"
                    stroke={pinCol}
                    strokeWidth={2 * s}
                    opacity={1 - pulse}
                  />
                  <circle cx={cx} cy={cy} r={8 * s} fill={pinCol} />
                  <circle cx={cx} cy={cy} r={3 * s} fill="#FFFFFF" />
                </g>
              );
            })}
          </svg>

          {/* Crisp HTML Pin Labels */}
          {data.pins.map((pin, idx) => {
            const cx = (pin.x / 100) * mapW;
            const cy = (pin.y / 100) * mapH;
            const pop = spring({
              frame: Math.max(0, frame - idx * 12 - 4),
              fps,
              config: { damping: 16, stiffness: 150 },
            });
            return (
              <div
                key={`lbl-${pin.id}`}
                style={{
                  position: "absolute",
                  left: Math.max(14 * s, Math.min(mapW - 190 * s, cx - 76 * s)),
                  top: cy + 16 * s,
                  padding: `${Math.round(5 * s)}px ${Math.round(10 * s)}px`,
                  borderRadius: Math.round(5 * s),
                  background: "rgba(9, 12, 18, 0.9)",
                  border: `1px solid ${pin.primary ? accent : secondary}99`,
                  opacity: pop,
                }}
              >
                <div
                  style={{
                    color: "#FFFFFF",
                    fontFamily: "'Segoe UI', sans-serif",
                    fontSize: Math.round(13 * s),
                    fontWeight: 700,
                  }}
                >
                  {pin.label}
                </div>
                {pin.coords ? (
                  <div
                    style={{
                      color: "rgba(243,234,216,0.72)",
                      fontFamily: "'Consolas', monospace",
                      fontSize: Math.round(11 * s),
                    }}
                  >
                    {pin.coords}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        {data.distanceNote ? (
          <div
            style={{
              position: "absolute",
              bottom: Math.round(14 * s),
              right: Math.round(14 * s),
              padding: `${Math.round(6 * s)}px ${Math.round(12 * s)}px`,
              borderRadius: Math.round(5 * s),
              background: `${accent}DD`,
              color: "#FFFFFF",
              fontFamily: "'Consolas', monospace",
              fontSize: Math.round(13 * s),
              fontWeight: 700,
            }}
          >
            {data.distanceNote}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

/**
 * SCENE 4: 2.5D Chronology Timeline Log (Sequential Illuminated Timestamps + Camera Drift)
 */
export const TimelineLogScene: React.FC<{
  data: TimelineLogSceneData;
  theme?: CasefileThemePalette;
  accent: string;
  secondary: string;
  durationInFrames: number;
}> = ({ data, theme = CASEFILE_VISUAL_STYLES["noir-crime"], accent, secondary, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const isLandscape = width > height;
  const s = isLandscape ? height / 720 : width / 720;
  const progress = Math.min(1, frame / Math.max(1, durationInFrames));
  const spineHeight = interpolate(progress, [0, 0.85], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const count = Math.max(1, data.entries.length);

  // Horizontal Widescreen Timeline for 16:9 YouTube Long
  if (isLandscape) {
    return (
      <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center" }}>
        <NoirBackdrop frame={frame} theme={theme} accent={accent} secondary={secondary} />

        <div
          style={{
            marginTop: Math.round(92 * s),
            width: Math.round(1120 * s),
          }}
        >
          <div
            style={{
              color: theme.textLight,
              fontFamily: theme.fontDisplay,
              fontSize: Math.round(32 * s),
              fontWeight: 700,
              marginBottom: Math.round(44 * s),
              paddingLeft: Math.round(16 * s),
              borderLeft: `${Math.max(4, Math.round(4 * s))}px solid ${accent}`,
            }}
          >
            {data.heading}
          </div>

          <div style={{ position: "relative", paddingTop: Math.round(36 * s) }}>
            {/* Animated Horizontal Spine */}
            <div
              style={{
                position: "absolute",
                top: Math.round(12 * s),
                left: Math.round(24 * s),
                right: Math.round(24 * s),
                height: Math.max(3, Math.round(3 * s)),
                background: "rgba(255,255,255,0.12)",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: `${spineHeight}%`,
                  background: `linear-gradient(90deg, ${secondary}, ${accent})`,
                  boxShadow: `0 0 ${Math.round(12 * s)}px ${accent}`,
                }}
              />
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "row",
                gap: Math.round(22 * s),
                alignItems: "stretch",
              }}
            >
              {data.entries.map((entry, idx) => {
                const enterFrame = Math.round((idx / count) * durationInFrames * 0.65);
                const pop = spring({
                  frame: Math.max(0, frame - enterFrame),
                  fps,
                  config: { damping: 16, stiffness: 140 },
                });
                const isCrit = Boolean(entry.critical);
                return (
                  <div
                    key={idx}
                    style={{
                      flex: 1,
                      position: "relative",
                      padding: `${Math.round(22 * s)}px ${Math.round(22 * s)}px`,
                      borderRadius: Math.round(12 * s),
                      background: isCrit
                        ? "linear-gradient(155deg, rgba(127, 29, 29, 0.45) 0%, rgba(18, 14, 18, 0.92) 100%)"
                        : "rgba(17, 20, 28, 0.88)",
                      border: `1px solid ${isCrit ? accent : "rgba(243, 234, 216, 0.16)"}`,
                      boxShadow: `0 ${Math.round(14 * s)}px ${Math.round(32 * s)}px rgba(0,0,0,0.6)`,
                      opacity: pop,
                      transform: `translateY(${(1 - pop) * 24 * s}px)`,
                    }}
                  >
                    <div
                      style={{
                        position: "absolute",
                        top: -Math.round(32 * s),
                        left: Math.round(24 * s),
                        width: Math.round(16 * s),
                        height: Math.round(16 * s),
                        borderRadius: 999,
                        background: isCrit ? accent : secondary,
                        border: `${Math.max(2, Math.round(2.5 * s))}px solid ${theme.bgBase}`,
                        boxShadow: `0 0 ${Math.round(12 * s)}px ${isCrit ? accent : secondary}`,
                      }}
                    />
                    <div
                      style={{
                        color: isCrit ? "#FCA5A5" : secondary,
                        fontFamily: theme.fontMono,
                        fontSize: Math.round(15 * s),
                        fontWeight: 700,
                        letterSpacing: "0.06em",
                      }}
                    >
                      {entry.time}
                    </div>
                    <div
                      style={{
                        marginTop: Math.round(8 * s),
                        color: theme.textLight,
                        fontFamily: theme.fontDisplay,
                        fontSize: Math.round(22 * s),
                        fontWeight: 700,
                        lineHeight: 1.22,
                      }}
                    >
                      {entry.title}
                    </div>
                    <div
                      style={{
                        marginTop: Math.round(10 * s),
                        color: "rgba(243, 234, 216, 0.8)",
                        fontFamily: "'Segoe UI', sans-serif",
                        fontSize: Math.round(16 * s),
                        lineHeight: 1.42,
                      }}
                    >
                      {entry.detail}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center" }}>
      <NoirBackdrop frame={frame} theme={theme} accent={accent} secondary={secondary} />

      <div
        style={{
          marginTop: Math.round(182 * s),
          width: Math.round(580 * s),
          perspective: `${Math.round(1300 * s)}px`,
        }}
      >
        <div
          style={{
            color: "#F3EAD8",
            fontFamily: "'Georgia', serif",
            fontSize: Math.round(28 * s),
            fontWeight: 700,
            marginBottom: Math.round(26 * s),
            paddingLeft: Math.round(14 * s),
            borderLeft: `${Math.max(4, Math.round(4 * s))}px solid ${accent}`,
          }}
        >
          {data.heading}
        </div>

        <div
          style={{
            position: "relative",
            paddingLeft: Math.round(40 * s),
            display: "flex",
            flexDirection: "column",
            gap: Math.round(18 * s),
            transform: `rotateY(${interpolate(progress, [0, 1], [-3, 2])}deg)`,
          }}
        >
          {/* Animated Vertical Spine */}
          <div
            style={{
              position: "absolute",
              left: Math.round(13 * s),
              top: Math.round(12 * s),
              bottom: Math.round(12 * s),
              width: Math.max(2, Math.round(3 * s)),
              background: "rgba(255,255,255,0.12)",
            }}
          >
            <div
              style={{
                width: "100%",
                height: `${spineHeight}%`,
                background: `linear-gradient(180deg, ${secondary}, ${accent})`,
                boxShadow: `0 0 ${Math.round(12 * s)}px ${accent}`,
              }}
            />
          </div>

          {data.entries.map((entry, idx) => {
            const enterFrame = Math.round((idx / count) * durationInFrames * 0.65);
            const pop = spring({
              frame: Math.max(0, frame - enterFrame),
              fps,
              config: { damping: 16, stiffness: 140 },
            });
            const isCrit = Boolean(entry.critical);

            return (
              <div
                key={idx}
                style={{
                  position: "relative",
                  padding: `${Math.round(16 * s)}px ${Math.round(20 * s)}px`,
                  borderRadius: Math.round(10 * s),
                  background: isCrit
                    ? "linear-gradient(135deg, rgba(127, 29, 29, 0.45) 0%, rgba(18, 14, 18, 0.92) 100%)"
                    : "rgba(17, 20, 28, 0.88)",
                  border: `1px solid ${isCrit ? accent : "rgba(243, 234, 216, 0.16)"}`,
                  boxShadow: isCrit
                    ? `0 ${Math.round(12 * s)}px ${Math.round(32 * s)}px rgba(0,0,0,0.65), 0 0 ${Math.round(22 * s)}px ${accent}33`
                    : `0 ${Math.round(10 * s)}px ${Math.round(24 * s)}px rgba(0,0,0,0.55)`,
                  opacity: pop,
                  transform: `translateX(${(1 - pop) * 28 * s}px)`,
                }}
              >
                {/* Spine Node Dot */}
                <div
                  style={{
                    position: "absolute",
                    left: -Math.round(34 * s),
                    top: Math.round(22 * s),
                    width: Math.round(15 * s),
                    height: Math.round(15 * s),
                    borderRadius: 999,
                    background: isCrit ? accent : secondary,
                    border: `${Math.max(2, Math.round(2.5 * s))}px solid #090B10`,
                    boxShadow: `0 0 ${Math.round(12 * s)}px ${isCrit ? accent : secondary}`,
                  }}
                />
                <div
                  style={{
                    color: isCrit ? "#FCA5A5" : secondary,
                    fontFamily: "'Consolas', monospace",
                    fontSize: Math.round(14 * s),
                    fontWeight: 700,
                    letterSpacing: "0.06em",
                  }}
                >
                  {entry.time}
                </div>
                <div
                  style={{
                    marginTop: Math.round(4 * s),
                    color: "#FFFFFF",
                    fontFamily: "'Georgia', serif",
                    fontSize: Math.round(20 * s),
                    fontWeight: 700,
                  }}
                >
                  {entry.title}
                </div>
                <div
                  style={{
                    marginTop: Math.round(4 * s),
                    color: "rgba(243, 234, 216, 0.78)",
                    fontFamily: "'Segoe UI', sans-serif",
                    fontSize: Math.round(15 * s),
                    lineHeight: 1.38,
                  }}
                >
                  {entry.detail}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/**
 * SCENE 5: 2.5D Archival Photo / News Clipping Dossier (Polaroid frame + Ken Burns inner zoom + spotlight + optional stamp)
 */
export const PhotoDossierScene: React.FC<{
  data: PhotoDossierSceneData;
  theme?: CasefileThemePalette;
  accent: string;
  secondary: string;
  durationInFrames: number;
}> = ({ data, theme = CASEFILE_VISUAL_STYLES["noir-crime"], accent, secondary, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const isLandscape = width > height;
  const s = isLandscape ? height / 720 : width / 720;
  const progress = Math.min(1, frame / Math.max(1, durationInFrames));
  const ease = Easing.bezier(0.37, 0, 0.63, 1)(progress);

  const cardPop = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 120 },
  });
  const cardScale = interpolate(ease, [0, 1], [0.98, 1.04]);
  const cardRotY = interpolate(ease, [0, 1], [-4, 3.5]);
  const cardRotX = interpolate(ease, [0, 1], [4.5, 1.5]);
  const cardRotZ = interpolate(ease, [0, 1], [-2.2, -0.5]);
  const imgScale = interpolate(ease, [0, 1], [1.02, 1.13]);

  const stampStart = Math.round(durationInFrames * 0.56);
  const stampProg = spring({
    frame: Math.max(0, frame - stampStart),
    fps,
    config: { damping: 12, stiffness: 220 },
  });

  // Widescreen 16:9 Layout: Archival Polaroid Left + Editorial Note Card Right
  if (isLandscape) {
    return (
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        <NoirBackdrop frame={frame} theme={theme} accent={accent} secondary={secondary} />

        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: Math.round(48 * s),
            width: Math.round(1120 * s),
            marginBottom: Math.round(48 * s),
            perspective: `${Math.round(1400 * s)}px`,
          }}
        >
          {/* Left: Tilted Archival Photo Frame */}
          <div
            style={{
              position: "relative",
              width: Math.round(560 * s),
              padding: `${Math.round(18 * s)}px ${Math.round(18 * s)}px ${Math.round(24 * s)}px`,
              borderRadius: Math.round(8 * s),
              background: `linear-gradient(165deg, ${theme.paperLight} 0%, ${theme.paperMid} 72%, ${theme.paperDark} 100%)`,
              boxShadow: `0 ${Math.round(28 * s)}px ${Math.round(64 * s)}px rgba(0,0,0,0.85)`,
              transform: `scale(${(0.92 + cardPop * 0.08) * cardScale}) rotateY(${cardRotY}deg) rotateZ(${cardRotZ}deg)`,
            }}
          >
            <div
              style={{
                position: "relative",
                width: "100%",
                height: Math.round(375 * s),
                borderRadius: Math.round(4 * s),
                overflow: "hidden",
                background: "#0C0E14",
              }}
            >
              <Img
                src={staticFile(data.imageSrc)}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  transform: `scale(${imgScale})`,
                  filter: "contrast(1.08) saturate(0.88)",
                }}
              />
              {data.archiveLabel ? (
                <div
                  style={{
                    position: "absolute",
                    top: Math.round(14 * s),
                    left: Math.round(14 * s),
                    padding: `${Math.round(5 * s)}px ${Math.round(12 * s)}px`,
                    borderRadius: Math.round(4 * s),
                    background: "rgba(9, 11, 16, 0.86)",
                    borderLeft: `${Math.max(3, Math.round(3 * s))}px solid ${accent}`,
                    color: theme.textLight,
                    fontFamily: theme.fontMono,
                    fontSize: Math.round(13 * s),
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                  }}
                >
                  {data.archiveLabel}
                </div>
              ) : null}
            </div>
          </div>

          {/* Right: Documentary Context + Stamp */}
          <div
            style={{
              flex: 1,
              position: "relative",
              display: "flex",
              flexDirection: "column",
              gap: Math.round(18 * s),
              opacity: cardPop,
              transform: `translateX(${(1 - cardPop) * 32 * s}px)`,
            }}
          >
            <div
              style={{
                width: Math.round(64 * s),
                height: Math.max(3, Math.round(4 * s)),
                background: `linear-gradient(90deg, ${accent}, ${secondary})`,
              }}
            />
            <div
              style={{
                color: theme.textLight,
                fontFamily: theme.fontDisplay,
                fontSize: Math.round(42 * s),
                fontWeight: 800,
                lineHeight: 1.15,
                textShadow: "0 6px 24px rgba(0,0,0,0.9)",
              }}
            >
              {data.headline}
            </div>
            {data.note ? (
              <div
                style={{
                  color: "rgba(248, 242, 230, 0.84)",
                  fontFamily: "'Segoe UI', sans-serif",
                  fontSize: Math.round(21 * s),
                  lineHeight: 1.48,
                }}
              >
                {data.note}
              </div>
            ) : null}
            {data.stamp && frame >= stampStart ? (
              <div
                style={{
                  alignSelf: "flex-start",
                  marginTop: Math.round(8 * s),
                  padding: `${Math.round(7 * s)}px ${Math.round(20 * s)}px`,
                  border: `${Math.max(3, Math.round(3.5 * s))}px solid ${secondary}`,
                  borderRadius: Math.round(6 * s),
                  color: secondary,
                  fontFamily: "'Impact', 'Segoe UI', sans-serif",
                  fontSize: Math.round(24 * s),
                  fontWeight: 900,
                  letterSpacing: "0.14em",
                  textTransform: "uppercase",
                  opacity: stampProg * 0.9,
                  transform: `rotate(-6deg) scale(${interpolate(stampProg, [0, 1], [1.6, 1])})`,
                }}
              >
                {data.stamp}
              </div>
            ) : null}
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center" }}>
      <NoirBackdrop frame={frame} theme={theme} accent={accent} secondary={secondary} />

      <div
        style={{
          marginTop: Math.round(160 * s),
          width: Math.round(590 * s),
          perspective: `${Math.round(1400 * s)}px`,
        }}
      >
        <div
          style={{
            position: "relative",
            padding: `${Math.round(20 * s)}px ${Math.round(20 * s)}px ${Math.round(30 * s)}px`,
            borderRadius: Math.round(8 * s),
            background: "linear-gradient(165deg, #F6EFE0 0%, #E9DEC7 72%, #DDD0B4 100%)",
            border: "1px solid rgba(110, 90, 62, 0.38)",
            boxShadow: `0 ${Math.round(32 * s)}px ${Math.round(70 * s)}px rgba(0,0,0,0.85)`,
            transform: `scale(${(0.9 + cardPop * 0.1) * cardScale}) rotateX(${cardRotX}deg) rotateY(${cardRotY}deg) rotateZ(${cardRotZ}deg)`,
          }}
        >
          {/* Masking Tape Strips at Top Corners */}
          <div
            style={{
              position: "absolute",
              top: -Math.round(14 * s),
              left: Math.round(42 * s),
              width: Math.round(86 * s),
              height: Math.round(24 * s),
              background: "rgba(229, 213, 174, 0.65)",
              transform: "rotate(-12deg)",
              borderRadius: 2,
            }}
          />
          <div
            style={{
              position: "absolute",
              top: -Math.round(14 * s),
              right: Math.round(42 * s),
              width: Math.round(86 * s),
              height: Math.round(24 * s),
              background: "rgba(229, 213, 174, 0.65)",
              transform: "rotate(10deg)",
              borderRadius: 2,
            }}
          />

          {/* Archival Photo Viewport with Smooth Inner Ken Burns */}
          <div
            style={{
              position: "relative",
              width: "100%",
              height: Math.round(410 * s),
              borderRadius: Math.round(4 * s),
              overflow: "hidden",
              background: "#0C0E14",
            }}
          >
            <Img
              src={staticFile(data.imageSrc)}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                transform: `scale(${imgScale})`,
                filter: "contrast(1.08) saturate(0.86)",
              }}
            />
            <div
              style={{
                position: "absolute",
                inset: 0,
                background:
                  "radial-gradient(circle at 50% 42%, transparent 38%, rgba(8,10,15,0.58) 100%)",
              }}
            />
            {data.archiveLabel ? (
              <div
                style={{
                  position: "absolute",
                  top: Math.round(14 * s),
                  left: Math.round(14 * s),
                  padding: `${Math.round(5 * s)}px ${Math.round(12 * s)}px`,
                  borderRadius: Math.round(4 * s),
                  background: "rgba(9, 11, 16, 0.86)",
                  borderLeft: `${Math.max(3, Math.round(3 * s))}px solid ${accent}`,
                  color: "#F3EAD8",
                  fontFamily: "'Consolas', monospace",
                  fontSize: Math.round(13 * s),
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                }}
              >
                {data.archiveLabel}
              </div>
            ) : null}
          </div>

          {/* Polaroid Bottom Archival Caption */}
          <div style={{ marginTop: Math.round(20 * s), padding: `0 ${Math.round(6 * s)}px` }}>
            <div
              style={{
                color: "#1B1611",
                fontFamily: "'Georgia', serif",
                fontSize: Math.round(26 * s),
                fontWeight: 800,
                lineHeight: 1.2,
              }}
            >
              {data.headline}
            </div>
            {data.note ? (
              <div
                style={{
                  marginTop: Math.round(8 * s),
                  color: "#4B4136",
                  fontFamily: "'Segoe UI', sans-serif",
                  fontSize: Math.round(16 * s),
                  fontWeight: 500,
                  lineHeight: 1.38,
                }}
              >
                {data.note}
              </div>
            ) : null}
          </div>

          {data.stamp && frame >= stampStart ? (
            <div
              style={{
                position: "absolute",
                right: Math.round(24 * s),
                bottom: Math.round(18 * s),
                padding: `${Math.round(6 * s)}px ${Math.round(16 * s)}px`,
                border: `${Math.max(3, Math.round(3 * s))}px solid ${accent}`,
                borderRadius: Math.round(6 * s),
                color: accent,
                fontFamily: "'Impact', 'Segoe UI', sans-serif",
                fontSize: Math.round(22 * s),
                fontWeight: 900,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                opacity: stampProg * 0.86,
                transform: `rotate(-9deg) scale(${interpolate(stampProg, [0, 1], [1.7, 1])})`,
              }}
            >
              {data.stamp}
            </div>
          ) : null}
        </div>
      </div>
    </AbsoluteFill>
  );
};
