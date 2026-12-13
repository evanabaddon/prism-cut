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
import type { CasefileThemePalette } from "./CasefileThemes";
import { EvidenceGlyph, NoirBackdrop } from "./CasefileVisuals";
import type {
  FullbleedCinemaSceneData,
  PhotoCollageSceneData,
  QuoteManuscriptSceneData,
  SplitCompareSceneData,
} from "./types";

const DUST_SEEDS = Array.from({ length: 18 }, (_, i) => ({
  x: ((i * 53 + 17) % 92) + 4,
  y: ((i * 37 + 11) % 86) + 7,
  r: 1.4 + (i % 4) * 0.9,
  speed: 0.22 + (i % 5) * 0.08,
  phase: i * 1.1,
}));

/**
 * SCENE 6 (v2.0): Full-Bleed Cinematic Photo with Ken Burns Parallax & Atmospheric Dust
 */
export const FullbleedCinemaScene: React.FC<{
  data: FullbleedCinemaSceneData;
  theme: CasefileThemePalette;
  accent: string;
  secondary: string;
  durationInFrames: number;
}> = ({ data, theme, accent, secondary, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const s = width / 720;
  const progress = Math.min(1, frame / Math.max(1, durationInFrames));
  const ease = Easing.bezier(0.37, 0, 0.63, 1)(progress);

  const motion = data.motion ?? "zoom-in";
  const imgScale =
    motion === "zoom-out"
      ? interpolate(ease, [0, 1], [1.18, 1.04])
      : motion === "zoom-in"
        ? interpolate(ease, [0, 1], [1.04, 1.18])
        : 1.14;
  const tx =
    motion === "pan-left"
      ? interpolate(ease, [0, 1], [28 * s, -28 * s])
      : motion === "pan-right"
        ? interpolate(ease, [0, 1], [-28 * s, 28 * s])
        : 0;

  const textOp = interpolate(frame, [8, 24], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const textY = interpolate(frame, [8, 26], [18 * s, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });

  return (
    <AbsoluteFill style={{ backgroundColor: theme.bgBase, overflow: "hidden" }}>
      <Img
        src={staticFile(data.imageSrc)}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          transform: `translateX(${tx}px) scale(${imgScale})`,
          filter:
            theme.id === "cold-archive"
              ? "contrast(1.1) saturate(0.65) hue-rotate(8deg)"
              : theme.id === "sepia-folklore"
                ? "contrast(1.08) sepia(0.36) saturate(0.85)"
                : "contrast(1.1) saturate(0.88)",
        }}
      />

      {/* Atmospheric Color Grade & Deep Documentary Scrim */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 50% 38%, ${theme.beamPrimary} 0%, rgba(5,6,9,0.58) 72%, rgba(5,6,9,0.88) 100%), linear-gradient(180deg, rgba(6,6,8,0.68) 0%, rgba(6,6,8,0.18) 28%, rgba(6,6,8,0.22) 58%, rgba(6,6,8,0.92) 100%)`,
        }}
      />

      {/* Floating Atmospheric Dust Motes */}
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        {DUST_SEEDS.map((d, idx) => {
          const cy = ((d.y / 100) * height - frame * d.speed * 1.4 + height) % height;
          const cx = (d.x / 100) * width + Math.sin(frame * 0.03 + d.phase) * 14 * s;
          return (
            <circle
              key={idx}
              cx={cx}
              cy={cy}
              r={d.r * s}
              fill={secondary}
              opacity={0.28 + 0.22 * Math.sin(frame * 0.05 + d.phase)}
            />
          );
        })}
      </svg>

      {/* Clean Documentary Title Block in Upper-Middle Safe Zone */}
      <div
        style={{
          position: "absolute",
          top: Math.round(170 * s),
          left: Math.round(48 * s),
          right: Math.round(48 * s),
          opacity: textOp,
          transform: `translateY(${textY}px)`,
        }}
      >
        {data.eyebrow ? (
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: Math.round(10 * s),
              marginBottom: Math.round(14 * s),
            }}
          >
            <div
              style={{
                width: Math.round(28 * s),
                height: Math.max(2, Math.round(2.5 * s)),
                background: secondary,
              }}
            />
            <span
              style={{
                color: secondary,
                fontFamily: theme.fontMono,
                fontSize: Math.round(15 * s),
                fontWeight: 700,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                textShadow: "0 2px 12px rgba(0,0,0,0.95)",
              }}
            >
              {data.eyebrow}
            </span>
          </div>
        ) : null}

        <div
          style={{
            color: theme.textLight,
            fontFamily: theme.fontDisplay,
            fontSize: Math.round(48 * s),
            fontWeight: 800,
            lineHeight: 1.14,
            textShadow: "0 8px 34px rgba(0,0,0,0.95)",
          }}
        >
          {data.headline}
        </div>

        {data.subline ? (
          <div
            style={{
              marginTop: Math.round(14 * s),
              maxWidth: "90%",
              color: "rgba(250, 244, 232, 0.86)",
              fontFamily: "'Segoe UI', sans-serif",
              fontSize: Math.round(20 * s),
              fontWeight: 500,
              lineHeight: 1.4,
              textShadow: "0 4px 18px rgba(0,0,0,0.95)",
            }}
          >
            {data.subline}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

/**
 * SCENE 7 (v2.0): Multi-Photo Archival Collage / Stacked Clippings (ideal for 2-4 local photos!)
 */
export const PhotoCollageScene: React.FC<{
  data: PhotoCollageSceneData;
  theme: CasefileThemePalette;
  accent: string;
  secondary: string;
  durationInFrames: number;
}> = ({ data, theme, accent, secondary, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { width, fps } = useVideoConfig();
  const s = width / 720;
  const photos = data.photos.slice(0, 4);
  const count = Math.max(1, photos.length);
  const progress = Math.min(1, frame / Math.max(1, durationInFrames));
  const activeIdx = Math.min(count - 1, Math.floor(progress * count));

  // Responsive staggered gallery positions inside the central stage
  const layouts: Record<
    number,
    Array<{ left: number; top: number; w: number; h: number; rot: number }>
  > = {
    1: [{ left: 65, top: 185, w: 590, h: 480, rot: -1.5 }],
    2: [
      { left: 48, top: 155, w: 430, h: 320, rot: -4 },
      { left: 242, top: 430, w: 430, h: 320, rot: 3.5 },
    ],
    3: [
      { left: 44, top: 148, w: 365, h: 270, rot: -4.5 },
      { left: 312, top: 245, w: 365, h: 270, rot: 4 },
      { left: 118, top: 495, w: 470, h: 295, rot: -1.8 },
    ],
    4: [
      { left: 42, top: 150, w: 310, h: 255, rot: -3.5 },
      { left: 368, top: 175, w: 310, h: 255, rot: 3.2 },
      { left: 52, top: 448, w: 310, h: 255, rot: 2.6 },
      { left: 362, top: 470, w: 310, h: 255, rot: -3.0 },
    ],
  };

  const slots = layouts[count] ?? layouts[3];

  return (
    <AbsoluteFill style={{ alignItems: "center" }}>
      <NoirBackdrop frame={frame} theme={theme} accent={accent} secondary={secondary} />

      {data.heading ? (
        <div
          style={{
            marginTop: Math.round(92 * s),
            padding: `${Math.round(6 * s)}px ${Math.round(18 * s)}px`,
            borderLeft: `${Math.max(3, Math.round(3.5 * s))}px solid ${secondary}`,
            background: "rgba(10, 9, 8, 0.78)",
            color: theme.textLight,
            fontFamily: theme.fontMono,
            fontSize: Math.round(16 * s),
            fontWeight: 700,
            letterSpacing: "0.09em",
            textTransform: "uppercase",
            zIndex: 20,
          }}
        >
          {data.heading}
        </div>
      ) : null}

      {photos.map((photo, idx) => {
        const slot = slots[idx];
        const enterFrame = Math.round((idx / count) * durationInFrames * 0.55);
        const pop = spring({
          frame: Math.max(0, frame - enterFrame),
          fps,
          config: { damping: 16, stiffness: 135 },
        });
        const isFocused = idx === activeIdx;
        const innerZoom = interpolate(
          Math.max(0, frame - enterFrame),
          [0, Math.max(30, durationInFrames - enterFrame)],
          [1.02, 1.12],
          { extrapolateRight: "clamp" }
        );

        return (
          <div
            key={`${photo.imageSrc}-${idx}`}
            style={{
              position: "absolute",
              left: Math.round(slot.left * s),
              top: Math.round(slot.top * s),
              width: Math.round(slot.w * s),
              padding: `${Math.round(11 * s)}px ${Math.round(11 * s)}px ${Math.round(14 * s)}px`,
              borderRadius: Math.round(6 * s),
              background: `linear-gradient(160deg, ${theme.paperLight} 0%, ${theme.paperMid} 100%)`,
              border: isFocused
                ? `${Math.max(2, Math.round(2.5 * s))}px solid ${secondary}`
                : "1px solid rgba(40,30,20,0.28)",
              boxShadow: isFocused
                ? `0 ${Math.round(24 * s)}px ${Math.round(52 * s)}px rgba(0,0,0,0.82), 0 0 ${Math.round(26 * s)}px ${secondary}44`
                : `0 ${Math.round(16 * s)}px ${Math.round(34 * s)}px rgba(0,0,0,0.72)`,
              opacity: pop,
              transform: `scale(${(0.86 + pop * 0.14) * (isFocused ? 1.035 : 0.985)}) rotate(${slot.rot}deg)`,
              zIndex: isFocused ? 15 : 5 + idx,
            }}
          >
            <div
              style={{
                position: "relative",
                width: "100%",
                height: Math.round((slot.h - 56) * s),
                borderRadius: Math.round(4 * s),
                overflow: "hidden",
                background: "#0A0A0D",
              }}
            >
              <Img
                src={staticFile(photo.imageSrc)}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  transform: `scale(${innerZoom})`,
                  filter: isFocused
                    ? "contrast(1.08) saturate(0.95)"
                    : "contrast(1.04) saturate(0.72) brightness(0.86)",
                }}
              />
              {photo.tag ? (
                <div
                  style={{
                    position: "absolute",
                    bottom: Math.round(8 * s),
                    left: Math.round(8 * s),
                    padding: `${Math.round(3 * s)}px ${Math.round(9 * s)}px`,
                    borderRadius: Math.round(4 * s),
                    background: isFocused ? accent : "rgba(10,10,14,0.84)",
                    color: "#FFFFFF",
                    fontFamily: theme.fontMono,
                    fontSize: Math.round(11 * s),
                    fontWeight: 700,
                    letterSpacing: "0.06em",
                  }}
                >
                  {photo.tag}
                </div>
              ) : null}
            </div>
            <div
              style={{
                marginTop: Math.round(10 * s),
                color: theme.inkDark,
                fontFamily: theme.fontDisplay,
                fontSize: Math.round(17 * s),
                fontWeight: 700,
                lineHeight: 1.2,
              }}
            >
              {photo.label}
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/**
 * SCENE 8 (v2.0): Split-Screen Comparison (MITOS vs FAKTA / DULU vs SEKARANG)
 */
export const SplitCompareScene: React.FC<{
  data: SplitCompareSceneData;
  theme: CasefileThemePalette;
  accent: string;
  secondary: string;
  durationInFrames: number;
}> = ({ data, theme, accent, secondary, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { width, fps } = useVideoConfig();
  const s = width / 720;

  const topPop = spring({ frame, fps, config: { damping: 16, stiffness: 130 } });
  const botPop = spring({
    frame: Math.max(0, frame - Math.round(durationInFrames * 0.24)),
    fps,
    config: { damping: 16, stiffness: 130 },
  });
  const divPop = spring({
    frame: Math.max(0, frame - 14),
    fps,
    config: { damping: 14, stiffness: 170 },
  });

  const renderPanel = (
    spec: SplitCompareSceneData["top"],
    pop: number,
    fromX: number
  ) => {
    const borderCol = spec.emphasize ? secondary : accent;
    return (
      <div
        style={{
          position: "relative",
          width: Math.round(610 * s),
          height: Math.round(310 * s),
          borderRadius: Math.round(14 * s),
          overflow: "hidden",
          background: theme.bgSurface,
          border: `${Math.max(2, Math.round(2 * s))}px solid ${borderCol}99`,
          boxShadow: `0 ${Math.round(20 * s)}px ${Math.round(48 * s)}px rgba(0,0,0,0.75)`,
          opacity: pop,
          transform: `translateX(${(1 - pop) * fromX * s}px)`,
        }}
      >
        {spec.imageSrc ? (
          <Img
            src={staticFile(spec.imageSrc)}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              opacity: 0.36,
              filter: "contrast(1.1) saturate(0.8)",
            }}
          />
        ) : null}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(135deg, rgba(10,8,7,0.88) 0%, rgba(10,8,7,0.62) 60%, rgba(10,8,7,0.92) 100%)",
          }}
        />
        <div
          style={{
            position: "relative",
            zIndex: 2,
            height: "100%",
            padding: `${Math.round(26 * s)}px ${Math.round(28 * s)}px`,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            gap: Math.round(12 * s),
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div
              style={{
                padding: `${Math.round(5 * s)}px ${Math.round(14 * s)}px`,
                borderRadius: Math.round(4 * s),
                background: spec.emphasize ? secondary : accent,
                color: spec.emphasize ? "#14100B" : "#FFFFFF",
                fontFamily: theme.fontMono,
                fontSize: Math.round(14 * s),
                fontWeight: 800,
                letterSpacing: "0.1em",
              }}
            >
              {spec.badge}
            </div>
            {spec.icon ? (
              <EvidenceGlyph icon={spec.icon} color={borderCol} size={Math.round(38 * s)} />
            ) : null}
          </div>

          <div
            style={{
              color: theme.textLight,
              fontFamily: theme.fontDisplay,
              fontSize: Math.round(30 * s),
              fontWeight: 800,
              lineHeight: 1.18,
            }}
          >
            {spec.title}
          </div>

          <div
            style={{
              color: "rgba(248, 242, 230, 0.84)",
              fontFamily: "'Segoe UI', sans-serif",
              fontSize: Math.round(18 * s),
              lineHeight: 1.4,
            }}
          >
            {spec.detail}
          </div>
        </div>
      </div>
    );
  };

  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-start" }}>
      <NoirBackdrop frame={frame} theme={theme} accent={accent} secondary={secondary} />

      <div
        style={{
          marginTop: Math.round(138 * s),
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: Math.round(20 * s),
          position: "relative",
        }}
      >
        {renderPanel(data.top, topPop, -45)}

        {/* Glowing Center Divider Badge */}
        <div
          style={{
            position: "relative",
            width: Math.round(560 * s),
            height: Math.round(32 * s),
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            opacity: divPop,
            transform: `scale(${0.7 + divPop * 0.3})`,
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              height: Math.max(2, Math.round(2 * s)),
              background: `linear-gradient(90deg, transparent, ${secondary}, transparent)`,
            }}
          />
          <div
            style={{
              position: "relative",
              padding: `${Math.round(5 * s)}px ${Math.round(20 * s)}px`,
              borderRadius: 999,
              background: theme.bgBase,
              border: `2px solid ${secondary}`,
              color: secondary,
              fontFamily: theme.fontMono,
              fontSize: Math.round(15 * s),
              fontWeight: 800,
              letterSpacing: "0.14em",
            }}
          >
            {data.dividerLabel ?? "VS"}
          </div>
        </div>

        {renderPanel(data.bottom, botPop, 45)}
      </div>
    </AbsoluteFill>
  );
};

/**
 * SCENE 9 (v2.0): Monumental Documentary Quote / Key Term Manuscript Reveal
 */
export const QuoteManuscriptScene: React.FC<{
  data: QuoteManuscriptSceneData;
  theme: CasefileThemePalette;
  accent: string;
  secondary: string;
  durationInFrames: number;
}> = ({ data, theme, accent, secondary, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { width } = useVideoConfig();
  const s = width / 720;
  const progress = Math.min(1, frame / Math.max(1, durationInFrames));
  const ease = Easing.bezier(0.22, 1, 0.36, 1)(Math.min(1, frame / 28));
  const bgScale = interpolate(progress, [0, 1], [1.06, 1.15]);

  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-start" }}>
      <NoirBackdrop frame={frame} theme={theme} accent={accent} secondary={secondary} />

      {data.backdropImageSrc ? (
        <AbsoluteFill style={{ overflow: "hidden" }}>
          <Img
            src={staticFile(data.backdropImageSrc)}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              transform: `scale(${bgScale})`,
              filter: "blur(10px) brightness(0.32) saturate(0.7)",
            }}
          />
        </AbsoluteFill>
      ) : null}

      <div
        style={{
          position: "relative",
          zIndex: 4,
          marginTop: Math.round(265 * s),
          width: Math.round(580 * s),
          textAlign: "center",
          opacity: ease,
          transform: `translateY(${(1 - ease) * 24 * s}px)`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: Math.round(22 * s),
        }}
      >
        <div
          style={{
            width: Math.round(74 * s),
            height: Math.max(2, Math.round(3 * s)),
            background: `linear-gradient(90deg, transparent, ${secondary}, transparent)`,
          }}
        />

        {data.eyebrow ? (
          <div
            style={{
              color: secondary,
              fontFamily: theme.fontMono,
              fontSize: Math.round(16 * s),
              fontWeight: 700,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
            }}
          >
            {data.eyebrow}
          </div>
        ) : null}

        <div
          style={{
            color: theme.textLight,
            fontFamily: theme.fontDisplay,
            fontSize: Math.round(44 * s),
            fontWeight: 700,
            fontStyle: "italic",
            lineHeight: 1.24,
            textShadow: "0 10px 36px rgba(0,0,0,0.95)",
          }}
        >
          “{data.quote}”
        </div>

        {data.attribution ? (
          <div
            style={{
              color: "rgba(248, 242, 230, 0.78)",
              fontFamily: "'Segoe UI', sans-serif",
              fontSize: Math.round(19 * s),
              fontWeight: 500,
              letterSpacing: "0.04em",
            }}
          >
            — {data.attribution}
          </div>
        ) : null}

        <div
          style={{
            width: Math.round(74 * s),
            height: Math.max(2, Math.round(3 * s)),
            background: `linear-gradient(90deg, transparent, ${accent}, transparent)`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
