import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  OffthreadVideo,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { CasefileThemePalette } from "./CasefileThemes";
import { EvidenceGlyph, NoirBackdrop } from "./CasefileVisuals";
import type {
  ChapterTitleSceneData,
  FullbleedCinemaSceneData,
  PhotoCollageSceneData,
  QuoteManuscriptSceneData,
  SplitCompareSceneData,
  VideoBrollSceneData,
} from "./types";

const DUST_SEEDS = Array.from({ length: 18 }, (_, i) => ({
  x: ((i * 53 + 17) % 92) + 4,
  y: ((i * 37 + 11) % 86) + 7,
  r: 1.4 + (i % 4) * 0.9,
  speed: 0.22 + (i % 5) * 0.08,
  phase: i * 1.1,
}));

function getScale(width: number, height: number): { isLandscape: boolean; s: number } {
  const isLandscape = width > height;
  return { isLandscape, s: isLandscape ? height / 720 : width / 720 };
}

/**
 * SCENE 6: Full-Bleed Cinematic Photo with Ken Burns Parallax & Atmospheric Dust (9:16 & 16:9 Native)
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
  const { isLandscape, s } = getScale(width, height);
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

      <AbsoluteFill
        style={{
          background: isLandscape
            ? `linear-gradient(90deg, rgba(6,6,8,0.86) 0%, rgba(6,6,8,0.42) 48%, rgba(6,6,8,0.18) 100%), linear-gradient(180deg, rgba(6,6,8,0.45) 0%, rgba(6,6,8,0.08) 32%, rgba(6,6,8,0.88) 100%)`
            : `radial-gradient(circle at 50% 38%, ${theme.beamPrimary} 0%, rgba(5,6,9,0.58) 72%, rgba(5,6,9,0.88) 100%), linear-gradient(180deg, rgba(6,6,8,0.68) 0%, rgba(6,6,8,0.18) 28%, rgba(6,6,8,0.22) 58%, rgba(6,6,8,0.92) 100%)`,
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

      {/* Editorial Title Block (Lower-Left in 16:9 YouTube Long; Upper-Middle in 9:16 Shorts) */}
      <div
        style={{
          position: "absolute",
          top: isLandscape ? undefined : Math.round(170 * s),
          bottom: isLandscape ? Math.round(138 * s) : undefined,
          left: Math.round((isLandscape ? 82 : 48) * s),
          right: isLandscape ? undefined : Math.round(48 * s),
          maxWidth: isLandscape ? Math.round(740 * s) : undefined,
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
            fontSize: Math.round((isLandscape ? 54 : 48) * s),
            fontWeight: 800,
            lineHeight: 1.12,
            textShadow: "0 8px 34px rgba(0,0,0,0.95)",
          }}
        >
          {data.headline}
        </div>

        {data.subline ? (
          <div
            style={{
              marginTop: Math.round(14 * s),
              maxWidth: "92%",
              color: "rgba(250, 244, 232, 0.88)",
              fontFamily: "'Segoe UI', sans-serif",
              fontSize: Math.round((isLandscape ? 21 : 20) * s),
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
 * SCENE 7: Multi-Photo Archival Collage / Stacked Clippings (9:16 Staggered & 16:9 Horizontal Gallery)
 */
export const PhotoCollageScene: React.FC<{
  data: PhotoCollageSceneData;
  theme: CasefileThemePalette;
  accent: string;
  secondary: string;
  durationInFrames: number;
}> = ({ data, theme, accent, secondary, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const { isLandscape, s } = getScale(width, height);
  const photos = data.photos.slice(0, 4);
  const count = Math.max(1, photos.length);
  const progress = Math.min(1, frame / Math.max(1, durationInFrames));
  const activeIdx = Math.min(count - 1, Math.floor(progress * count));

  const portraitLayouts: Record<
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

  const landscapeLayouts: Record<
    number,
    Array<{ left: number; top: number; w: number; h: number; rot: number }>
  > = {
    1: [{ left: 320, top: 130, w: 640, h: 420, rot: -1.2 }],
    2: [
      { left: 110, top: 148, w: 500, h: 380, rot: -3 },
      { left: 670, top: 162, w: 500, h: 380, rot: 2.8 },
    ],
    3: [
      { left: 72, top: 166, w: 365, h: 340, rot: -3.5 },
      { left: 458, top: 138, w: 365, h: 340, rot: 1.2 },
      { left: 842, top: 172, w: 365, h: 340, rot: 3.2 },
    ],
    4: [
      { left: 52, top: 170, w: 282, h: 320, rot: -3.2 },
      { left: 350, top: 142, w: 282, h: 320, rot: 2.2 },
      { left: 648, top: 168, w: 282, h: 320, rot: -2.0 },
      { left: 946, top: 146, w: 282, h: 320, rot: 3.0 },
    ],
  };

  const slots = (isLandscape ? landscapeLayouts : portraitLayouts)[count] ?? portraitLayouts[3];

  return (
    <AbsoluteFill style={{ alignItems: "center" }}>
      <NoirBackdrop frame={frame} theme={theme} accent={accent} secondary={secondary} />

      {data.heading ? (
        <div
          style={{
            marginTop: Math.round((isLandscape ? 54 : 92) * s),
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
 * SCENE 8: Split-Screen Comparison (Top/Bottom in 9:16 Shorts; Left vs Right in 16:9 YouTube Long!)
 */
export const SplitCompareScene: React.FC<{
  data: SplitCompareSceneData;
  theme: CasefileThemePalette;
  accent: string;
  secondary: string;
  durationInFrames: number;
}> = ({ data, theme, accent, secondary, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const { isLandscape, s } = getScale(width, height);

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
          width: Math.round((isLandscape ? 520 : 610) * s),
          height: Math.round((isLandscape ? 430 : 310) * s),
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
            gap: Math.round(14 * s),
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
              fontSize: Math.round((isLandscape ? 33 : 30) * s),
              fontWeight: 800,
              lineHeight: 1.18,
            }}
          >
            {spec.title}
          </div>

          <div
            style={{
              color: "rgba(248, 242, 230, 0.86)",
              fontFamily: "'Segoe UI', sans-serif",
              fontSize: Math.round((isLandscape ? 19 : 18) * s),
              lineHeight: 1.44,
            }}
          >
            {spec.detail}
          </div>
        </div>
      </div>
    );
  };

  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: isLandscape ? "center" : "flex-start",
      }}
    >
      <NoirBackdrop frame={frame} theme={theme} accent={accent} secondary={secondary} />

      <div
        style={{
          marginTop: isLandscape ? -Math.round(28 * s) : Math.round(138 * s),
          display: "flex",
          flexDirection: isLandscape ? "row" : "column",
          alignItems: "center",
          gap: Math.round(20 * s),
          position: "relative",
        }}
      >
        {renderPanel(data.top, topPop, -45)}

        {/* Glowing Center Divider Badge (Vertical in 16:9, Horizontal in 9:16) */}
        <div
          style={{
            position: "relative",
            width: isLandscape ? Math.round(64 * s) : Math.round(560 * s),
            height: isLandscape ? Math.round(380 * s) : Math.round(32 * s),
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
              left: isLandscape ? "50%" : 0,
              right: isLandscape ? undefined : 0,
              top: isLandscape ? 0 : "50%",
              bottom: isLandscape ? 0 : undefined,
              width: isLandscape ? Math.max(2, Math.round(2 * s)) : undefined,
              height: isLandscape ? undefined : Math.max(2, Math.round(2 * s)),
              background: isLandscape
                ? `linear-gradient(180deg, transparent, ${secondary}, transparent)`
                : `linear-gradient(90deg, transparent, ${secondary}, transparent)`,
            }}
          />
          <div
            style={{
              position: "relative",
              padding: `${Math.round(6 * s)}px ${Math.round(18 * s)}px`,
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
 * SCENE 9: Monumental Documentary Quote / Key Term Manuscript Reveal (9:16 & 16:9 Native)
 */
export const QuoteManuscriptScene: React.FC<{
  data: QuoteManuscriptSceneData;
  theme: CasefileThemePalette;
  accent: string;
  secondary: string;
  durationInFrames: number;
}> = ({ data, theme, accent, secondary, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const { isLandscape, s } = getScale(width, height);
  const progress = Math.min(1, frame / Math.max(1, durationInFrames));
  const ease = Easing.bezier(0.22, 1, 0.36, 1)(Math.min(1, frame / 28));
  const bgScale = interpolate(progress, [0, 1], [1.06, 1.15]);

  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: isLandscape ? "center" : "flex-start",
      }}
    >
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
          marginTop: isLandscape ? -Math.round(32 * s) : Math.round(265 * s),
          width: Math.round((isLandscape ? 920 : 580) * s),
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
            width: Math.round(84 * s),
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
            fontSize: Math.round((isLandscape ? 46 : 44) * s),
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
            width: Math.round(84 * s),
            height: Math.max(2, Math.round(3 * s)),
            background: `linear-gradient(90deg, transparent, ${accent}, transparent)`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};

/**
 * SCENE 10 (v2.5): Documentary Chapter Title Card (Netflix / Lemmino Chapter Interstitial for YouTube Long)
 */
export const ChapterTitleScene: React.FC<{
  data: ChapterTitleSceneData;
  theme: CasefileThemePalette;
  accent: string;
  secondary: string;
  durationInFrames: number;
}> = ({ data, theme, accent, secondary, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const { isLandscape, s } = getScale(width, height);
  const progress = Math.min(1, frame / Math.max(1, durationInFrames));
  const enter = Easing.bezier(0.22, 1, 0.36, 1)(Math.min(1, frame / 24));
  const lineW = interpolate(enter, [0, 1], [10, isLandscape ? 160 : 96]);
  const bgScale = interpolate(progress, [0, 1], [1.04, 1.12]);

  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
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
              filter: "blur(8px) brightness(0.28) saturate(0.65)",
            }}
          />
        </AbsoluteFill>
      ) : null}

      <div
        style={{
          position: "relative",
          zIndex: 5,
          maxWidth: Math.round((isLandscape ? 940 : 600) * s),
          padding: `0 ${Math.round(32 * s)}px`,
          textAlign: "center",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: Math.round(18 * s),
          opacity: enter,
          transform: `scale(${0.95 + enter * 0.05})`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: Math.round(18 * s) }}>
          <div
            style={{
              width: Math.round(lineW * s),
              height: Math.max(2, Math.round(2 * s)),
              background: `linear-gradient(90deg, transparent, ${secondary})`,
            }}
          />
          <span
            style={{
              color: secondary,
              fontFamily: theme.fontMono,
              fontSize: Math.round(18 * s),
              fontWeight: 800,
              letterSpacing: "0.24em",
              textTransform: "uppercase",
            }}
          >
            {data.chapterLabel}
          </span>
          <div
            style={{
              width: Math.round(lineW * s),
              height: Math.max(2, Math.round(2 * s)),
              background: `linear-gradient(90deg, ${secondary}, transparent)`,
            }}
          />
        </div>

        <div
          style={{
            color: theme.textLight,
            fontFamily: theme.fontDisplay,
            fontSize: Math.round((isLandscape ? 64 : 52) * s),
            fontWeight: 800,
            lineHeight: 1.12,
            letterSpacing: "-0.01em",
            textShadow: "0 12px 40px rgba(0,0,0,0.96)",
          }}
        >
          {data.title}
        </div>

        {data.subtitle ? (
          <div
            style={{
              maxWidth: "86%",
              color: "rgba(248, 242, 230, 0.8)",
              fontFamily: "'Segoe UI', sans-serif",
              fontSize: Math.round((isLandscape ? 22 : 20) * s),
              fontWeight: 500,
              lineHeight: 1.45,
            }}
          >
            {data.subtitle}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

/**
 * SCENE 11 (v2.5): Muted YouTube / Archival Video B-Roll Scene (Fullbleed Cinema or Framed Archive)
 * Plays external B-roll clips fetched via `scripts/fetch_broll.py` underneath the user's VO + BGM.
 */
export const VideoBrollScene: React.FC<{
  data: VideoBrollSceneData;
  theme: CasefileThemePalette;
  accent: string;
  secondary: string;
  durationInFrames: number;
}> = ({ data, theme, accent, secondary, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const { isLandscape, s } = getScale(width, height);
  const progress = Math.min(1, frame / Math.max(1, durationInFrames));
  const subtleZoom = interpolate(progress, [0, 1], [1.0, 1.06]);
  const textOp = interpolate(frame, [6, 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const videoFilter =
    theme.id === "cold-archive"
      ? "contrast(1.1) saturate(0.68) brightness(0.88)"
      : theme.id === "sepia-folklore"
        ? "contrast(1.08) sepia(0.32) saturate(0.84) brightness(0.88)"
        : "contrast(1.08) saturate(0.86) brightness(0.86)";

  const framing = data.framing ?? "fullbleed";

  return (
    <AbsoluteFill style={{ backgroundColor: theme.bgBase, alignItems: "center", justifyContent: "center" }}>
      {framing === "framed-archive" ? (
        <>
          <NoirBackdrop frame={frame} theme={theme} accent={accent} secondary={secondary} />
          <div
            style={{
              position: "relative",
              width: Math.round((isLandscape ? 980 : 620) * s),
              height: Math.round((isLandscape ? 520 : 420) * s),
              marginBottom: Math.round((isLandscape ? 42 : 90) * s),
              borderRadius: Math.round(10 * s),
              overflow: "hidden",
              border: `${Math.max(2, Math.round(2.5 * s))}px solid ${secondary}66`,
              boxShadow: `0 ${Math.round(28 * s)}px ${Math.round(68 * s)}px rgba(0,0,0,0.88)`,
            }}
          >
            <OffthreadVideo
              src={staticFile(data.videoSrc)}
              muted
              trimBefore={data.trimBeforeFrames ?? 0}
              playbackRate={data.playbackRate ?? 1}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                transform: `scale(${subtleZoom})`,
                filter: videoFilter,
              }}
            />
          </div>
        </>
      ) : (
        <AbsoluteFill style={{ overflow: "hidden" }}>
          <OffthreadVideo
            src={staticFile(data.videoSrc)}
            muted
            trimBefore={data.trimBeforeFrames ?? 0}
            playbackRate={data.playbackRate ?? 1}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              transform: `scale(${subtleZoom})`,
              filter: videoFilter,
            }}
          />
          <AbsoluteFill
            style={{
              background:
                "linear-gradient(180deg, rgba(6,6,8,0.45) 0%, rgba(6,6,8,0.08) 26%, rgba(6,6,8,0.14) 64%, rgba(6,6,8,0.88) 100%)",
            }}
          />
        </AbsoluteFill>
      )}

      {/* Optional Lower-Left Documentary Callout */}
      {data.headline || data.eyebrow ? (
        <div
          style={{
            position: "absolute",
            left: Math.round((isLandscape ? 72 : 44) * s),
            bottom: Math.round((isLandscape ? 128 : 270) * s),
            maxWidth: Math.round((isLandscape ? 760 : 600) * s),
            paddingLeft: Math.round(16 * s),
            borderLeft: `${Math.max(3, Math.round(4 * s))}px solid ${secondary}`,
            opacity: textOp,
          }}
        >
          {data.eyebrow ? (
            <div
              style={{
                color: secondary,
                fontFamily: theme.fontMono,
                fontSize: Math.round(14 * s),
                fontWeight: 700,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                textShadow: "0 2px 10px rgba(0,0,0,0.95)",
              }}
            >
              {data.eyebrow}
            </div>
          ) : null}
          {data.headline ? (
            <div
              style={{
                marginTop: Math.round(4 * s),
                color: theme.textLight,
                fontFamily: theme.fontDisplay,
                fontSize: Math.round((isLandscape ? 36 : 32) * s),
                fontWeight: 800,
                lineHeight: 1.18,
                textShadow: "0 6px 24px rgba(0,0,0,0.98)",
              }}
            >
              {data.headline}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Subtle Ethical Footage Attribution Credit */}
      {data.sourceCredit ? (
        <div
          style={{
            position: "absolute",
            right: Math.round((isLandscape ? 36 : 24) * s),
            bottom: Math.round((isLandscape ? 18 : 28) * s),
            padding: `${Math.round(3 * s)}px ${Math.round(10 * s)}px`,
            borderRadius: Math.round(4 * s),
            background: "rgba(8, 10, 14, 0.72)",
            color: "rgba(248, 242, 230, 0.72)",
            fontFamily: theme.fontMono,
            fontSize: Math.round(12 * s),
            fontWeight: 600,
          }}
        >
          {data.sourceCredit}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
