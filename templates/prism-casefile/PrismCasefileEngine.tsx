import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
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
  accent: string;
  secondary: string;
}> = ({ scene, accent, secondary }) => {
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
          accent={accent}
          secondary={secondary}
          durationInFrames={scene.durationInFrames}
        />
      );
      break;
  }

  return <AbsoluteFill style={{ opacity }}>{content}</AbsoluteFill>;
};

const CasefileOpeningTitle: React.FC<{ title: string; accent: string }> = ({
  title,
  accent,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames, width } = useVideoConfig();
  const s = width / 720;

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
        top: Math.round(52 * s),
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
          background: "rgba(9, 11, 16, 0.82)",
          borderBottom: `${Math.max(2, Math.round(2.5 * s))}px solid ${accent}`,
          color: "#F8F3E8",
          fontFamily: "'Georgia', 'Times New Roman', serif",
          fontSize: Math.round(26 * s),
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

const CasefileCaptions: React.FC<{
  captions: CasefileWord[];
  keywords: Set<string>;
  accent: string;
  secondary: string;
}> = ({ captions, keywords, accent, secondary }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const s = width / 720;
  const nowMs = (frame / fps) * 1000;

  const pages: CasefileWord[][] = [];
  for (let i = 0; i < captions.length; i += 4) {
    pages.push(captions.slice(i, i + 4));
  }

  const activePage = pages.find(
    (p) => nowMs >= p[0].startMs - 100 && nowMs <= p[p.length - 1].endMs + 280
  );
  if (!activePage) return null;

  const pageFade = interpolate(nowMs - activePage[0].startMs, [-80, 120], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        left: Math.round(38 * s),
        right: Math.round(38 * s),
        bottom: Math.round(162 * s),
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        alignItems: "center",
        gap: `${Math.round(8 * s)}px ${Math.round(14 * s)}px`,
        opacity: pageFade,
        fontFamily: "'Segoe UI', system-ui, -apple-system, sans-serif",
      }}
    >
      {activePage.map((item, idx) => {
        const clean = item.text.trim();
        const norm = clean.toLowerCase().replace(/[^a-z0-9\-]/g, "");
        const isNumber = /\d/.test(clean);
        const isActive = nowMs >= item.startMs && nowMs <= item.endMs + 110;
        const isPast = nowMs > item.endMs + 110;
        const isKey = keywords.has(norm) || isNumber;

        return (
          <span
            key={`${clean}-${idx}`}
            style={{
              fontSize: Math.round(35 * s),
              fontWeight: isActive || isKey ? 800 : 600,
              padding: isActive ? `${Math.round(2 * s)}px ${Math.round(9 * s)}px` : `0 ${Math.round(2 * s)}px`,
              borderRadius: Math.round(6 * s),
              background: isActive ? accent : "transparent",
              color: isActive
                ? "#FFFFFF"
                : isKey && isPast
                  ? secondary
                  : isPast
                    ? "#F8F3E8"
                    : "rgba(248, 243, 232, 0.54)",
              textShadow: isActive
                ? "0 2px 10px rgba(0,0,0,0.45)"
                : "0 4px 16px rgba(0,0,0,0.96)",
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
 * Full 2.5D Investigative / Mystery Documentary Story Composition
 */
export const PrismCasefileStory: React.FC<CasefileVideoPlan> = ({
  openingTitle,
  caseDateline,
  narrationFile,
  ambientBgmFile,
  brandHandle,
  accentColor = "#DC2626",
  secondaryColor = "#F59E0B",
  highlightKeywords = [],
  enableSfx = false,
  scenes,
  captions,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames, width } = useVideoConfig();
  const s = width / 720;

  const keywordSet = useMemo(
    () => new Set(highlightKeywords.map((k) => k.toLowerCase())),
    [highlightKeywords]
  );
  const progressPct = interpolate(frame, [0, durationInFrames], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#080A0F" }}>
      {scenes.map((scene, idx) => (
        <Sequence
          key={`${scene.beatTag}-${idx}`}
          from={scene.startFrame}
          durationInFrames={scene.durationInFrames}
        >
          <CasefileSceneWrapper
            scene={scene}
            accent={accentColor}
            secondary={secondaryColor}
          />
        </Sequence>
      ))}

      {/* Subtle Documentary Optical Vignette + Lower Caption Scrim */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle at 50% 42%, transparent 34%, rgba(4,6,10,0.68) 100%), linear-gradient(180deg, rgba(4,6,10,0.38) 0%, rgba(4,6,10,0) 16%, rgba(4,6,10,0) 62%, rgba(4,6,10,0.92) 100%)",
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
            background: `linear-gradient(90deg, ${accentColor}, ${secondaryColor})`,
            boxShadow: `0 0 12px ${accentColor}`,
          }}
        />
      </div>

      {/* Optional Story-Specific Dateline (top-left) */}
      {caseDateline ? (
        <div
          style={{
            position: "absolute",
            top: Math.round(28 * s),
            left: Math.round(28 * s),
            color: "rgba(243, 234, 216, 0.72)",
            fontFamily: "'Consolas', monospace",
            fontSize: Math.round(14 * s),
            fontWeight: 700,
            letterSpacing: "0.08em",
          }}
        >
          {caseDateline}
        </div>
      ) : null}

      {/* Optional Single Subtle Brand Handle */}
      {brandHandle ? (
        <div
          style={{
            position: "absolute",
            top: Math.round(28 * s),
            right: Math.round(28 * s),
            color: "rgba(255,255,255,0.55)",
            fontFamily: "'Segoe UI', sans-serif",
            fontSize: Math.round(15 * s),
            fontWeight: 600,
          }}
        >
          {brandHandle}
        </div>
      ) : null}

      <Sequence from={6} durationInFrames={96}>
        <CasefileOpeningTitle title={openingTitle} accent={accentColor} />
      </Sequence>

      <CasefileCaptions
        captions={captions}
        keywords={keywordSet}
        accent={accentColor}
        secondary={secondaryColor}
      />

      {narrationFile ? <Audio src={staticFile(narrationFile)} volume={1.0} /> : null}
      {ambientBgmFile ? <Audio src={staticFile(ambientBgmFile)} volume={0.18} /> : null}

      {/* Optional Tasteful Investigation SFX (boom, shutter, typewriter) */}
      {enableSfx
        ? scenes.map((sc, idx) => {
            if (!sc.sfx || sc.sfx === "none") return null;
            const sfxMap = {
              boom: { file: "sfx/boom.wav", vol: 0.24, dur: 48 },
              shutter: { file: "sfx/shutter.wav", vol: 0.18, dur: 20 },
              typewriter: { file: "sfx/typewriter.wav", vol: 0.16, dur: 36 },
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
 * High-CTR Documentary Investigation Cover Still (9:16, Zero AI Meta-Labels)
 */
export const PrismCasefileCover: React.FC<CasefileCoverProps> = ({
  headline,
  highlightTail,
  subline,
  caseDateline,
  accentColor = "#DC2626",
  secondaryColor = "#F59E0B",
  cards = DEFAULT_COVER_CARDS,
  links = [
    ["c1", "c2"],
    ["c2", "c3"],
  ],
}) => {
  const { width } = useVideoConfig();
  const s = width / 720;

  return (
    <AbsoluteFill style={{ backgroundColor: "#080A0F" }}>
      <NoirBackdrop frame={28} accent={accentColor} secondary={secondaryColor} />

      <div style={{ position: "absolute", inset: 0, transform: `translateY(${Math.round(-48 * s)}px)` }}>
        <EvidenceBoardScene
          data={{ kind: "evidence-board", cards, links }}
          accent={accentColor}
          secondary={secondaryColor}
          durationInFrames={90}
          staticFrame={76}
        />
      </div>

      {/* Dramatic Lower-Third Scrim */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle at 50% 34%, transparent 22%, rgba(5,7,11,0.58) 100%), linear-gradient(180deg, rgba(5,7,11,0.28) 0%, rgba(5,7,11,0) 24%, rgba(5,7,11,0.78) 62%, rgba(5,7,11,0.98) 100%)",
        }}
      />

      <div
        style={{
          position: "absolute",
          bottom: Math.round(122 * s),
          left: Math.round(44 * s),
          right: Math.round(44 * s),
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
              background: accentColor,
              color: "#FFFFFF",
              fontFamily: "'Consolas', monospace",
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
              background: `linear-gradient(90deg, ${accentColor}, ${secondaryColor})`,
              borderRadius: 999,
            }}
          />
        )}

        <div
          style={{
            color: "#FFFFFF",
            fontFamily: "'Georgia', 'Times New Roman', serif",
            fontSize: Math.round(52 * s),
            fontWeight: 800,
            lineHeight: 1.12,
            textShadow: "0 8px 32px rgba(0,0,0,0.96)",
          }}
        >
          {headline}{" "}
          <span style={{ color: secondaryColor }}>{highlightTail}</span>
        </div>

        <div
          style={{
            color: "rgba(243, 234, 216, 0.84)",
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
