import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  ChapterTitleScene,
  FullbleedCinemaScene,
  PhotoCollageScene,
  QuoteManuscriptScene,
  SplitCompareScene,
  VideoBrollScene,
} from "./CasefileCinemaScenes";
import {
  CASEFILE_VISUAL_STYLES,
  type CasefileThemePalette,
} from "./CasefileThemes";
import {
  EvidenceBoardScene,
  NoirBackdrop,
  PhotoDossierScene,
  RadarMapScene,
  RedactedDocScene,
  TimelineLogScene,
} from "./CasefileVisuals";
import type {
  CasefileCoverProps,
  CasefileScenePlan,
  CasefileVideoPlan,
  CasefileWord,
  EvidenceCardSpec,
} from "./types";

const CasefileSceneWrapper: React.FC<{
  scene: CasefileScenePlan;
  theme: CasefileThemePalette;
  accent: string;
  secondary: string;
}> = ({ scene, theme, accent, secondary }) => {
  const localFrame = useCurrentFrame();
  const fadeIn = interpolate(localFrame, [0, 8], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const fadeOut = interpolate(
    localFrame,
    [Math.max(0, scene.durationInFrames - 8), scene.durationInFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const opacity = Math.min(fadeIn, fadeOut);

  let content: React.ReactNode = null;
  switch (scene.data.kind) {
    case "evidence-board":
      content = (
        <EvidenceBoardScene
          data={scene.data}
          theme={theme}
          accent={accent}
          secondary={secondary}
          durationInFrames={scene.durationInFrames}
        />
      );
      break;
    case "redacted-doc":
      content = (
        <RedactedDocScene
          data={scene.data}
          theme={theme}
          accent={accent}
          secondary={secondary}
          durationInFrames={scene.durationInFrames}
        />
      );
      break;
    case "radar-map":
      content = (
        <RadarMapScene
          data={scene.data}
          theme={theme}
          accent={accent}
          secondary={secondary}
          durationInFrames={scene.durationInFrames}
        />
      );
      break;
    case "timeline-log":
      content = (
        <TimelineLogScene
          data={scene.data}
          theme={theme}
          accent={accent}
          secondary={secondary}
          durationInFrames={scene.durationInFrames}
        />
      );
      break;
    case "photo-dossier":
      content = (
        <PhotoDossierScene
          data={scene.data}
          theme={theme}
          accent={accent}
          secondary={secondary}
          durationInFrames={scene.durationInFrames}
        />
      );
      break;
    case "fullbleed-cinema":
      content = (
        <FullbleedCinemaScene
          data={scene.data}
          theme={theme}
          accent={accent}
          secondary={secondary}
          durationInFrames={scene.durationInFrames}
        />
      );
      break;
    case "photo-collage":
      content = (
        <PhotoCollageScene
          data={scene.data}
          theme={theme}
          accent={accent}
          secondary={secondary}
          durationInFrames={scene.durationInFrames}
        />
      );
      break;
    case "split-compare":
      content = (
        <SplitCompareScene
          data={scene.data}
          theme={theme}
          accent={accent}
          secondary={secondary}
          durationInFrames={scene.durationInFrames}
        />
      );
      break;
    case "quote-manuscript":
      content = (
        <QuoteManuscriptScene
          data={scene.data}
          theme={theme}
          accent={accent}
          secondary={secondary}
          durationInFrames={scene.durationInFrames}
        />
      );
      break;
    case "chapter-title":
      content = (
        <ChapterTitleScene
          data={scene.data}
          theme={theme}
          accent={accent}
          secondary={secondary}
          durationInFrames={scene.durationInFrames}
        />
      );
      break;
    case "video-broll":
      content = (
        <VideoBrollScene
          data={scene.data}
          theme={theme}
          accent={accent}
          secondary={secondary}
          durationInFrames={scene.durationInFrames}
        />
      );
      break;
  }

  return <AbsoluteFill style={{ opacity }}>{content}</AbsoluteFill>;
};

const CasefileOpeningTitle: React.FC<{
  title: string;
  theme: CasefileThemePalette;
  accent: string;
}> = ({ title, theme, accent }) => {
  const frame = useCurrentFrame();
  const { durationInFrames, width, height } = useVideoConfig();
  const isLandscape = width > height;
  const s = isLandscape ? height / 720 : width / 720;

  const op = interpolate(
    frame,
    [0, 12, durationInFrames - 16, durationInFrames],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const ty = interpolate(frame, [0, 16], [14 * s, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });

  return (
    <div
      style={{
        position: "absolute",
        top: Math.round((isLandscape ? 32 : 52) * s),
        left: Math.round(40 * s),
        right: Math.round(40 * s),
        textAlign: "center",
        opacity: op,
        transform: `translateY(${ty}px)`,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          display: "inline-block",
          padding: `${Math.round(8 * s)}px ${Math.round(18 * s)}px`,
          borderRadius: Math.round(6 * s),
          background: "rgba(9, 11, 16, 0.78)",
          borderBottom: `${Math.max(2, Math.round(2.5 * s))}px solid ${accent}`,
          color: theme.textLight,
          fontFamily: theme.fontDisplay,
          fontSize: Math.round(25 * s),
          fontWeight: 700,
          lineHeight: 1.25,
          textShadow: "0 4px 18px rgba(0,0,0,0.9)",
        }}
      >
        {title}
      </div>
    </div>
  );
};

/**
 * Dynamic Documentary Captions — adapts to both `visualStyle` AND aspect ratio
 * (4-word punchy captions in 9:16 Shorts; 8-word sleek lower-third cinema subtitles in 16:9 YouTube Long!)
 */
const CasefileCaptions: React.FC<{
  captions: CasefileWord[];
  keywords: Set<string>;
  theme: CasefileThemePalette;
  accent: string;
  secondary: string;
}> = ({ captions, keywords, theme, accent, secondary }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isLandscape = width > height;
  const s = isLandscape ? height / 720 : width / 720;
  const nowMs = (frame / fps) * 1000;
  const wordsPerPage = isLandscape ? 8 : 4;

  const pages: CasefileWord[][] = [];
  for (let i = 0; i < captions.length; i += wordsPerPage) {
    pages.push(captions.slice(i, i + wordsPerPage));
  }

  const activePage = pages.find(
    (p) => nowMs >= p[0].startMs - 100 && nowMs <= p[p.length - 1].endMs + 280
  );
  if (!activePage) return null;

  const pageFade = interpolate(nowMs - activePage[0].startMs, [-80, 120], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const mode = theme.captionMode;

  return (
    <div
      style={{
        position: "absolute",
        left: Math.round((isLandscape ? 110 : 38) * s),
        right: Math.round((isLandscape ? 110 : 38) * s),
        bottom: Math.round((isLandscape ? 42 : 162) * s),
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        alignItems: "center",
        gap: `${Math.round(8 * s)}px ${Math.round((isLandscape ? 11 : 14) * s)}px`,
        opacity: pageFade,
        fontFamily:
          mode === "gold-glow"
            ? theme.fontDisplay
            : "'Segoe UI', system-ui, -apple-system, sans-serif",
      }}
    >
      {activePage.map((item, idx) => {
        const clean = item.text.trim();
        const norm = clean.toLowerCase().replace(/[^a-z0-9\-]/g, "");
        const isNumber = /\d/.test(clean);
        const isActive = nowMs >= item.startMs && nowMs <= item.endMs + 110;
        const isPast = nowMs > item.endMs + 110;
        const isKey = keywords.has(norm) || isNumber;

        let background = "transparent";
        let color = isPast ? theme.textLight : "rgba(248, 243, 232, 0.56)";
        let borderBottom = "none";
        let textShadow = "0 4px 16px rgba(0,0,0,0.96)";
        let padding = `0 ${Math.round(2 * s)}px`;

        if (isActive) {
          if (mode === "pill") {
            background = accent;
            color = "#FFFFFF";
            padding = `${Math.round(2 * s)}px ${Math.round(10 * s)}px`;
            textShadow = "0 2px 10px rgba(0,0,0,0.45)";
          } else if (mode === "gold-glow") {
            color = secondary;
            textShadow = `0 0 ${Math.round(24 * s)}px ${secondary}BB, 0 4px 18px rgba(0,0,0,0.98)`;
          } else if (mode === "cyan-underline") {
            color = "#FFFFFF";
            borderBottom = `${Math.max(3, Math.round(4 * s))}px solid ${secondary}`;
            padding = `0 ${Math.round(3 * s)}px ${Math.round(2 * s)}px`;
            textShadow = `0 0 ${Math.round(18 * s)}px ${secondary}99, 0 4px 16px rgba(0,0,0,0.98)`;
          } else {
            background = theme.paperLight;
            color = theme.inkDark;
            padding = `${Math.round(2 * s)}px ${Math.round(10 * s)}px`;
            textShadow = "none";
          }
        } else if (isKey && isPast) {
          color = secondary;
        }

        const baseFont = isLandscape ? 28 : mode === "gold-glow" ? 37 : 35;

        return (
          <span
            key={`${clean}-${idx}`}
            style={{
              fontSize: Math.round(baseFont * s),
              fontWeight: isActive || isKey ? 800 : 600,
              padding,
              borderRadius: Math.round(6 * s),
              background,
              color,
              borderBottom,
              textShadow,
              letterSpacing: "-0.01em",
            }}
          >
            {clean}
          </span>
        );
      })}
    </div>
  );
};

/**
 * Full 2.5D + Cinematic Documentary Story Composition (Prism Casefile 2.5 — Native 9:16 Shorts & 16:9 YouTube Long)
 */
export const PrismCasefileStory: React.FC<CasefileVideoPlan> = ({
  openingTitle,
  visualStyle = "noir-crime",
  caseDateline,
  narrationFile,
  ambientBgmFile,
  brandHandle,
  accentColor,
  secondaryColor,
  highlightKeywords = [],
  enableSfx = false,
  scenes,
  captions,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames, width, height } = useVideoConfig();
  const isLandscape = width > height;
  const s = isLandscape ? height / 720 : width / 720;
  const theme = CASEFILE_VISUAL_STYLES[visualStyle] ?? CASEFILE_VISUAL_STYLES["noir-crime"];
  const accent = accentColor ?? theme.accent;
  const secondary = secondaryColor ?? theme.secondary;

  const keywordSet = useMemo(
    () => new Set(highlightKeywords.map((k) => k.toLowerCase())),
    [highlightKeywords]
  );
  const progressPct = interpolate(frame, [0, durationInFrames], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const firstKind = scenes[0]?.data.kind;
  const hideTopOpeningTitle =
    firstKind === "fullbleed-cinema" ||
    firstKind === "chapter-title" ||
    firstKind === "video-broll";

  return (
    <AbsoluteFill style={{ backgroundColor: theme.bgBase }}>
      {scenes.map((scene, idx) => (
        <Sequence
          key={`${scene.beatTag}-${idx}`}
          from={scene.startFrame}
          durationInFrames={scene.durationInFrames}
        >
          <CasefileSceneWrapper
            scene={scene}
            theme={theme}
            accent={accent}
            secondary={secondary}
          />
        </Sequence>
      ))}

      {/* Subtle Documentary Optical Vignette + Lower Caption Scrim */}
      <AbsoluteFill
        style={{
          background: isLandscape
            ? "radial-gradient(circle at 50% 45%, transparent 45%, rgba(4,6,10,0.58) 100%), linear-gradient(180deg, rgba(4,6,10,0.28) 0%, rgba(4,6,10,0) 14%, rgba(4,6,10,0) 76%, rgba(4,6,10,0.88) 100%)"
            : "radial-gradient(circle at 50% 42%, transparent 34%, rgba(4,6,10,0.64) 100%), linear-gradient(180deg, rgba(4,6,10,0.34) 0%, rgba(4,6,10,0) 16%, rgba(4,6,10,0) 62%, rgba(4,6,10,0.92) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* Clean Text-Free Thin Progress Line */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: Math.max(4, Math.round(5 * s)),
          background: "rgba(255,255,255,0.1)",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${progressPct}%`,
            background: `linear-gradient(90deg, ${accent}, ${secondary})`,
            boxShadow: `0 0 12px ${accent}`,
          }}
        />
      </div>

      {caseDateline ? (
        <div
          style={{
            position: "absolute",
            top: Math.round((isLandscape ? 22 : 28) * s),
            left: Math.round((isLandscape ? 32 : 28) * s),
            color: "rgba(243, 234, 216, 0.74)",
            fontFamily: theme.fontMono,
            fontSize: Math.round(14 * s),
            fontWeight: 700,
            letterSpacing: "0.08em",
          }}
        >
          {caseDateline}
        </div>
      ) : null}

      {brandHandle ? (
        <div
          style={{
            position: "absolute",
            top: Math.round((isLandscape ? 22 : 28) * s),
            right: Math.round((isLandscape ? 32 : 28) * s),
            color: "rgba(255,255,255,0.58)",
            fontFamily: "'Segoe UI', sans-serif",
            fontSize: Math.round(15 * s),
            fontWeight: 600,
          }}
        >
          {brandHandle}
        </div>
      ) : null}

      {!hideTopOpeningTitle ? (
        <Sequence from={6} durationInFrames={96}>
          <CasefileOpeningTitle title={openingTitle} theme={theme} accent={accent} />
        </Sequence>
      ) : null}

      <CasefileCaptions
        captions={captions}
        keywords={keywordSet}
        theme={theme}
        accent={accent}
        secondary={secondary}
      />

      {narrationFile ? <Audio src={staticFile(narrationFile)} volume={1.0} /> : null}
      {ambientBgmFile ? <Audio src={staticFile(ambientBgmFile)} volume={0.18} /> : null}

      {enableSfx
        ? scenes.map((sc, idx) => {
            if (!sc.sfx || sc.sfx === "none") return null;
            const sfxMap = {
              boom: { file: "sfx/boom.wav", vol: 0.24, dur: 48 },
              shutter: { file: "sfx/shutter.wav", vol: 0.18, dur: 20 },
              typewriter: { file: "sfx/typewriter.wav", vol: 0.16, dur: 36 },
              whoosh: { file: "sfx/whoosh.wav", vol: 0.18, dur: 22 },
            };
            const cue = sfxMap[sc.sfx];
            return (
              <Sequence
                key={`sfx-${idx}`}
                from={Math.max(0, sc.startFrame)}
                durationInFrames={cue.dur}
              >
                <Audio src={staticFile(cue.file)} volume={cue.vol} />
              </Sequence>
            );
          })
        : null}
    </AbsoluteFill>
  );
};

const DEFAULT_COVER_CARDS: EvidenceCardSpec[] = [
  { id: "c1", label: "Sinyal Terakhir", tag: "02:14 WIB", icon: "signal", x: 28, y: 34, rotate: -6 },
  { id: "c2", label: "Berkas Tertutup", tag: "ARSIP", icon: "document", x: 72, y: 28, rotate: 5, highlight: true },
  { id: "c3", label: "Lokasi Kosong", tag: "TITIK B", icon: "location", x: 52, y: 68, rotate: -2 },
];

/**
 * Multi-Style Documentary Cover & YouTube 16:9 Thumbnail Still
 * Auto-adapts to BOTH 9:16 Shorts Cover (1080x1920) AND 16:9 YouTube Thumbnail (1280x720 / 1920x1080)!
 */
export const PrismCasefileCover: React.FC<CasefileCoverProps> = ({
  coverStyle = "evidence-board",
  visualStyle = "noir-crime",
  headline,
  highlightTail,
  subline,
  caseDateline,
  accentColor,
  secondaryColor,
  heroImageSrc,
  cards = DEFAULT_COVER_CARDS,
  links = [
    ["c1", "c2"],
    ["c2", "c3"],
  ],
}) => {
  const { width, height } = useVideoConfig();
  const isLandscape = width > height;
  const s = isLandscape ? height / 720 : width / 720;
  const theme = CASEFILE_VISUAL_STYLES[visualStyle] ?? CASEFILE_VISUAL_STYLES["noir-crime"];
  const accent = accentColor ?? theme.accent;
  const secondary = secondaryColor ?? theme.secondary;

  // LAYOUT 2: Full-Bleed Cinema Poster (9:16 Centered Monument; 16:9 High-CTR Left-Text / Right-Hero YouTube Thumbnail)
  if (coverStyle === "fullbleed-poster") {
    return (
      <AbsoluteFill style={{ backgroundColor: theme.bgBase }}>
        {heroImageSrc ? (
          <Img
            src={staticFile(heroImageSrc)}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              objectPosition: isLandscape ? "70% center" : "center center",
              filter: "contrast(1.12) saturate(0.9)",
            }}
          />
        ) : (
          <NoirBackdrop frame={28} theme={theme} accent={accent} secondary={secondary} />
        )}

        <AbsoluteFill
          style={{
            background: isLandscape
              ? `linear-gradient(90deg, rgba(6,5,5,0.96) 0%, rgba(6,5,5,0.82) 44%, rgba(6,5,5,0.22) 78%, rgba(6,5,5,0.4) 100%), linear-gradient(180deg, rgba(6,5,5,0.3) 0%, rgba(6,5,5,0) 35%, rgba(6,5,5,0.75) 100%)`
              : `radial-gradient(circle at 50% 34%, ${theme.beamPrimary} 0%, rgba(5,5,8,0.52) 66%, rgba(5,5,8,0.92) 100%), linear-gradient(180deg, rgba(6,5,5,0.48) 0%, rgba(6,5,5,0.06) 28%, rgba(6,5,5,0.72) 62%, rgba(6,5,5,0.98) 100%)`,
          }}
        />

        {isLandscape ? (
          <div
            style={{
              position: "absolute",
              left: Math.round(64 * s),
              top: 0,
              bottom: 0,
              width: Math.round(690 * s),
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              gap: Math.round(18 * s),
            }}
          >
            {caseDateline ? (
              <div style={{ display: "flex", alignItems: "center", gap: Math.round(12 * s) }}>
                <div style={{ width: Math.round(36 * s), height: Math.max(3, Math.round(3 * s)), background: secondary }} />
                <span
                  style={{
                    color: secondary,
                    fontFamily: theme.fontMono,
                    fontSize: Math.round(18 * s),
                    fontWeight: 800,
                    letterSpacing: "0.16em",
                  }}
                >
                  {caseDateline}
                </span>
              </div>
            ) : null}
            <div
              style={{
                color: theme.textLight,
                fontFamily: theme.fontDisplay,
                fontSize: Math.round(72 * s),
                fontWeight: 800,
                lineHeight: 1.05,
                textShadow: "0 10px 36px rgba(0,0,0,0.98)",
              }}
            >
              {headline}
              <br />
              <span style={{ color: secondary }}>{highlightTail}</span>
            </div>
            <div
              style={{
                maxWidth: "90%",
                color: "rgba(248, 242, 230, 0.88)",
                fontFamily: "'Segoe UI', sans-serif",
                fontSize: Math.round(24 * s),
                fontWeight: 500,
                lineHeight: 1.38,
              }}
            >
              {subline}
            </div>
          </div>
        ) : (
          <>
            {caseDateline ? (
              <div
                style={{
                  position: "absolute",
                  top: Math.round(78 * s),
                  left: 0,
                  right: 0,
                  display: "flex",
                  justifyContent: "center",
                  alignItems: "center",
                  gap: Math.round(14 * s),
                }}
              >
                <div style={{ width: Math.round(42 * s), height: Math.max(2, Math.round(2 * s)), background: secondary }} />
                <span
                  style={{
                    color: secondary,
                    fontFamily: theme.fontMono,
                    fontSize: Math.round(16 * s),
                    fontWeight: 700,
                    letterSpacing: "0.18em",
                  }}
                >
                  {caseDateline}
                </span>
                <div style={{ width: Math.round(42 * s), height: Math.max(2, Math.round(2 * s)), background: secondary }} />
              </div>
            ) : null}

            <div
              style={{
                position: "absolute",
                bottom: Math.round(128 * s),
                left: Math.round(44 * s),
                right: Math.round(44 * s),
                textAlign: "center",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: Math.round(16 * s),
              }}
            >
              <div
                style={{
                  width: Math.round(72 * s),
                  height: Math.max(3, Math.round(3.5 * s)),
                  background: `linear-gradient(90deg, transparent, ${secondary}, transparent)`,
                }}
              />
              <div
                style={{
                  color: theme.textLight,
                  fontFamily: theme.fontDisplay,
                  fontSize: Math.round(58 * s),
                  fontWeight: 800,
                  lineHeight: 1.08,
                  textShadow: "0 10px 36px rgba(0,0,0,0.98)",
                }}
              >
                {headline}
                <br />
                <span style={{ color: secondary }}>{highlightTail}</span>
              </div>
              <div
                style={{
                  maxWidth: "92%",
                  color: "rgba(248, 242, 230, 0.86)",
                  fontFamily: "'Segoe UI', sans-serif",
                  fontSize: Math.round(22 * s),
                  fontWeight: 500,
                  lineHeight: 1.4,
                  textShadow: "0 4px 16px rgba(0,0,0,0.95)",
                }}
              >
                {subline}
              </div>
            </div>
          </>
        )}
      </AbsoluteFill>
    );
  }

  // LAYOUT 3: Classic Archival Newspaper / Manuscript Front Page Cover (9:16 Vertical & 16:9 2-Column)
  if (coverStyle === "archive-frontpage") {
    return (
      <AbsoluteFill style={{ backgroundColor: theme.bgBase, alignItems: "center", justifyContent: "center" }}>
        <NoirBackdrop frame={28} theme={theme} accent={accent} secondary={secondary} />

        <div
          style={{
            position: "relative",
            width: Math.round((isLandscape ? 1160 : 628) * s),
            height: Math.round((isLandscape ? 610 : 1108) * s),
            borderRadius: Math.round(8 * s),
            background: `linear-gradient(170deg, ${theme.paperLight} 0%, ${theme.paperMid} 70%, ${theme.paperDark} 100%)`,
            padding: `${Math.round(28 * s)}px ${Math.round(32 * s)}px`,
            boxShadow: `0 ${Math.round(32 * s)}px ${Math.round(80 * s)}px rgba(0,0,0,0.88)`,
            display: "flex",
            flexDirection: "column",
            gap: Math.round(18 * s),
          }}
        >
          <div
            style={{
              borderTop: `${Math.max(3, Math.round(3 * s))}px solid ${theme.inkDark}`,
              borderBottom: `1px solid ${theme.inkDark}`,
              padding: `${Math.round(8 * s)}px 0`,
              display: "flex",
              justifyContent: "space-between",
              color: theme.inkMuted,
              fontFamily: theme.fontMono,
              fontSize: Math.round(14 * s),
              fontWeight: 700,
              letterSpacing: "0.1em",
            }}
          >
            <span>{caseDateline ?? "ARSIP SEJARAH"}</span>
            <span style={{ color: accent }}>EDISI KHUSUS</span>
          </div>

          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: isLandscape ? "row" : "column",
              gap: Math.round(26 * s),
              alignItems: isLandscape ? "center" : "stretch",
            }}
          >
            <div
              style={{
                flex: isLandscape ? 1 : undefined,
                display: "flex",
                flexDirection: "column",
                gap: Math.round(16 * s),
              }}
            >
              <div
                style={{
                  color: theme.inkDark,
                  fontFamily: theme.fontDisplay,
                  fontSize: Math.round((isLandscape ? 54 : 48) * s),
                  fontWeight: 900,
                  lineHeight: 1.08,
                }}
              >
                {headline}{" "}
                <span style={{ color: accent }}>{highlightTail}</span>
              </div>
              {isLandscape ? (
                <div
                  style={{
                    paddingTop: Math.round(12 * s),
                    borderTop: `1px solid ${theme.inkDark}44`,
                    color: theme.inkDark,
                    fontFamily: "'Segoe UI', sans-serif",
                    fontSize: Math.round(21 * s),
                    fontWeight: 600,
                    lineHeight: 1.42,
                  }}
                >
                  {subline}
                </div>
              ) : null}
            </div>

            <div
              style={{
                width: isLandscape ? Math.round(520 * s) : "100%",
                height: isLandscape ? Math.round(455 * s) : Math.round(540 * s),
                border: `${Math.max(2, Math.round(2.5 * s))}px solid ${theme.inkDark}`,
                overflow: "hidden",
                background: "#141210",
              }}
            >
              {heroImageSrc ? (
                <Img
                  src={staticFile(heroImageSrc)}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    filter: "contrast(1.12) sepia(0.22) saturate(0.82)",
                  }}
                />
              ) : null}
            </div>

            {!isLandscape ? (
              <div
                style={{
                  paddingTop: Math.round(8 * s),
                  borderTop: `1px solid ${theme.inkDark}44`,
                  color: theme.inkDark,
                  fontFamily: "'Segoe UI', sans-serif",
                  fontSize: Math.round(22 * s),
                  fontWeight: 600,
                  lineHeight: 1.42,
                }}
              >
                {subline}
              </div>
            ) : null}
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // LAYOUT 1 (Default): Evidence Board Red-String Cover (9:16 & 16:9)
  return (
    <AbsoluteFill style={{ backgroundColor: theme.bgBase }}>
      <NoirBackdrop frame={28} theme={theme} accent={accent} secondary={secondary} />

      <div style={{ position: "absolute", inset: 0, transform: `translateY(${Math.round((isLandscape ? -18 : -48) * s)}px)` }}>
        <EvidenceBoardScene
          data={{ kind: "evidence-board", cards, links }}
          theme={theme}
          accent={accent}
          secondary={secondary}
          durationInFrames={90}
          staticFrame={76}
        />
      </div>

      <AbsoluteFill
        style={{
          background: isLandscape
            ? "linear-gradient(90deg, rgba(5,7,11,0.92) 0%, rgba(5,7,11,0.58) 46%, rgba(5,7,11,0.18) 100%), linear-gradient(180deg, rgba(5,7,11,0.2) 0%, rgba(5,7,11,0.84) 100%)"
            : "radial-gradient(circle at 50% 34%, transparent 22%, rgba(5,7,11,0.58) 100%), linear-gradient(180deg, rgba(5,7,11,0.28) 0%, rgba(5,7,11,0) 24%, rgba(5,7,11,0.78) 62%, rgba(5,7,11,0.98) 100%)",
        }}
      />

      <div
        style={{
          position: "absolute",
          bottom: Math.round((isLandscape ? 58 : 122) * s),
          left: Math.round((isLandscape ? 60 : 44) * s),
          right: isLandscape ? undefined : Math.round(44 * s),
          maxWidth: isLandscape ? Math.round(740 * s) : undefined,
          display: "flex",
          flexDirection: "column",
          gap: Math.round(14 * s),
        }}
      >
        {caseDateline ? (
          <div
            style={{
              alignSelf: "flex-start",
              padding: `${Math.round(5 * s)}px ${Math.round(12 * s)}px`,
              background: accent,
              color: "#FFFFFF",
              fontFamily: theme.fontMono,
              fontSize: Math.round(15 * s),
              fontWeight: 700,
              letterSpacing: "0.08em",
              borderRadius: Math.round(4 * s),
            }}
          >
            {caseDateline}
          </div>
        ) : (
          <div
            style={{
              width: Math.round(64 * s),
              height: Math.max(4, Math.round(4 * s)),
              background: `linear-gradient(90deg, ${accent}, ${secondary})`,
              borderRadius: 999,
            }}
          />
        )}

        <div
          style={{
            color: theme.textLight,
            fontFamily: theme.fontDisplay,
            fontSize: Math.round((isLandscape ? 62 : 52) * s),
            fontWeight: 800,
            lineHeight: 1.1,
            textShadow: "0 8px 32px rgba(0,0,0,0.96)",
          }}
        >
          {headline}{" "}
          <span style={{ color: secondary }}>{highlightTail}</span>
        </div>

        <div
          style={{
            color: "rgba(243, 234, 216, 0.86)",
            fontFamily: "'Segoe UI', sans-serif",
            fontSize: Math.round(22 * s),
            fontWeight: 500,
            lineHeight: 1.38,
          }}
        >
          {subline}
        </div>
      </div>
    </AbsoluteFill>
  );
};
