import React, { useMemo } from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { ClipLayoutId, ClipSafeZone, ClipThemeTokens } from "./ClipTheme";
import type { ClipWord } from "./types";

interface CaptionPage {
  words: ClipWord[];
  startFrame: number;
  endFrame: number;
}

const DEFAULT_WORDS_PER_PAGE: Record<ClipLayoutId, number> = {
  "clean-modern": 3,
  "pop-kinetic": 2,
  "editorial-frame": 4,
};

/** Groups words into short pages, breaking on page size, sentence ends and pauses over 1/3 s. */
export function buildCaptionPages(words: ClipWord[], wordsPerPage: number, fps: number): CaptionPage[] {
  const pages: CaptionPage[] = [];
  let current: ClipWord[] = [];
  const flush = () => {
    if (current.length) {
      pages.push({ words: current, startFrame: current[0].startFrame, endFrame: current[current.length - 1].endFrame });
      current = [];
    }
  };
  const pauseFrames = Math.round(fps / 3);
  for (const word of words) {
    if (!word.text.trim()) continue;
    const prev = current[current.length - 1];
    if (prev && (word.startFrame - prev.endFrame > pauseFrames || /[.!?…]$/.test(prev.text.trim()))) flush();
    current.push(word);
    if (current.length >= wordsPerPage) flush();
  }
  flush();
  return pages;
}

export const ClipCaptions: React.FC<{
  words: ClipWord[];
  layout: ClipLayoutId;
  theme: ClipThemeTokens;
  zone: ClipSafeZone;
  wordsPerPage?: number;
}> = ({ words, layout, theme, zone, wordsPerPage }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pages = useMemo(
    () => buildCaptionPages(words, Math.max(1, Math.min(6, wordsPerPage ?? DEFAULT_WORDS_PER_PAGE[layout])), fps),
    [words, wordsPerPage, layout, fps],
  );
  const holdFrames = Math.round(fps * 0.4);
  const pageIndex = pages.findIndex((p, i) => {
    const nextStart = pages[i + 1]?.startFrame ?? Number.POSITIVE_INFINITY;
    return frame >= p.startFrame && frame < Math.min(nextStart, p.endFrame + holdFrames);
  });
  if (pageIndex < 0) return null;
  const page = pages[pageIndex];
  const pageFrame = frame - page.startFrame;
  const enter = spring({ frame: pageFrame, fps, config: { damping: theme.damping, stiffness: theme.stiffness } });
  const u = zone.u;

  const base: React.CSSProperties = {
    fontFamily: theme.fontFamily,
    color: theme.text,
    lineHeight: 1.15,
    display: "inline-block",
  };
  const layoutStyle: Record<ClipLayoutId, React.CSSProperties> = {
    "clean-modern": { fontSize: 66 * u, fontWeight: 800, textShadow: "0 4px 16px rgba(0,0,0,0.65)" },
    "pop-kinetic": {
      fontSize: 78 * u,
      fontWeight: 900,
      textTransform: "uppercase",
      WebkitTextStroke: `${10 * u}px #0B0B0F`,
      paintOrder: "stroke fill",
      textShadow: `0 ${6 * u}px 0 rgba(0,0,0,0.55)`,
    },
    "editorial-frame": { fontSize: 58 * u, fontWeight: 700, textShadow: "0 3px 14px rgba(0,0,0,0.6)" },
  };

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: zone.left,
          right: zone.right,
          bottom: zone.captionBottom,
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          alignItems: "center",
          columnGap: layout === "pop-kinetic" ? 39 * u : 14 * u,
          rowGap: 6 * u,
          maxWidth: zone.captionMaxWidth,
          margin: "0 auto",
          opacity: interpolate(enter, [0, 1], [0, 1]),
          transform: `translateY(${interpolate(enter, [0, 1], [18 * u, 0])}px)`,
        }}
      >
        {page.words.map((word) => {
          const active = frame >= word.startFrame && frame < word.endFrame;
          const spoken = frame >= word.startFrame;
          const text = word.text.trim();
          let style: React.CSSProperties = { ...base, ...layoutStyle[layout] };
          if (layout === "clean-modern") {
            style = {
              ...style,
              padding: `${4 * u}px ${14 * u}px`,
              borderRadius: 14 * u,
              background: active ? theme.primary : "transparent",
              color: active ? theme.activeText : word.emphasis ? theme.secondary : theme.text,
            };
          } else if (layout === "pop-kinetic") {
            const pop = active
              ? spring({ frame: frame - word.startFrame, fps, config: { damping: theme.damping, stiffness: theme.stiffness } })
              : 0;
            style = {
              ...style,
              color: active ? theme.secondary : word.emphasis ? theme.primary : theme.text,
              transform: `scale(${1 + 0.08 * pop})`,
            };
          } else {
            style = {
              ...style,
              color: active || word.emphasis ? theme.secondary : theme.text,
              opacity: spoken ? 1 : 0.72,
              textShadow: active ? `0 0 ${20 * u}px ${theme.glow}, 0 3px 14px rgba(0,0,0,0.6)` : style.textShadow,
            };
          }
          return (
            <span key={`${word.startFrame}-${text}`} style={style}>
              {text}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export const ClipHookBanner: React.FC<{ text: string; theme: ClipThemeTokens; zone: ClipSafeZone }> = ({ text, theme, zone }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: theme.damping, stiffness: theme.stiffness } });
  const opacity = interpolate(frame, [0, 6, durationInFrames - 8, durationInFrames], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const u = zone.u;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          top: zone.top + 90 * u,
          left: zone.left,
          right: zone.right,
          display: "flex",
          justifyContent: "center",
          opacity,
          transform: `scale(${interpolate(pop, [0, 1], [0.8, 1])})`,
        }}
      >
        <div
          style={{
            background: theme.surface,
            border: `${2 * u}px solid ${theme.border}`,
            borderRadius: 24 * u,
            padding: `${18 * u}px ${30 * u}px`,
            color: theme.text,
            fontFamily: theme.fontFamily,
            fontSize: 46 * u,
            fontWeight: 800,
            lineHeight: 1.2,
            textAlign: "center",
            boxShadow: `0 ${16 * u}px ${40 * u}px ${theme.glow}`,
          }}
        >
          {text}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const ClipCalloutCard: React.FC<{
  eyebrow?: string;
  headline: string;
  theme: ClipThemeTokens;
  zone: ClipSafeZone;
}> = ({ eyebrow, headline, theme, zone }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: theme.damping, stiffness: theme.stiffness } });
  const exit = interpolate(frame, [durationInFrames - 8, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const u = zone.u;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          top: zone.top + (zone.portrait ? 220 : 60) * u,
          left: zone.left,
          maxWidth: 700 * u,
          background: theme.surface,
          border: `${2 * u}px solid ${theme.border}`,
          borderRadius: 26 * u,
          padding: `${22 * u}px ${28 * u}px`,
          boxShadow: `0 ${18 * u}px ${44 * u}px rgba(0,0,0,0.45)`,
          fontFamily: theme.fontFamily,
          opacity: Math.min(enter, exit),
          transform: `translateY(${interpolate(enter, [0, 1], [28 * u, 0])}px) scale(${interpolate(enter, [0, 1], [0.88, 1])})`,
          transformOrigin: "left top",
        }}
      >
        {eyebrow ? (
          <div
            style={{
              display: "inline-block",
              background: theme.primary,
              color: theme.activeText,
              borderRadius: 999,
              padding: `${6 * u}px ${16 * u}px`,
              fontSize: 26 * u,
              fontWeight: 800,
              letterSpacing: 1.5 * u,
              marginBottom: 12 * u,
            }}
          >
            {eyebrow}
          </div>
        ) : null}
        <div style={{ color: theme.text, fontSize: 48 * u, fontWeight: 800, lineHeight: 1.15 }}>{headline}</div>
      </div>
    </AbsoluteFill>
  );
};

export const ClipProgressBar: React.FC<{ theme: ClipThemeTokens; zone: ClipSafeZone }> = ({ theme, zone }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const pct = interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [0, 100], { extrapolateRight: "clamp" });
  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        height: 8 * zone.u,
        width: `${pct}%`,
        background: `linear-gradient(90deg, ${theme.primary}, ${theme.secondary})`,
      }}
    />
  );
};

export const ClipCornerPill: React.FC<{
  text: string;
  side: "left" | "right";
  theme: ClipThemeTokens;
  zone: ClipSafeZone;
  fadeOutAtFrame?: number;
}> = ({ text, side, theme, zone, fadeOutAtFrame }) => {
  const frame = useCurrentFrame();
  const u = zone.u;
  const opacity =
    fadeOutAtFrame === undefined
      ? 0.82
      : interpolate(frame, [0, 8, fadeOutAtFrame - 10, fadeOutAtFrame], [0, 0.9, 0.9, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
  return (
    <div
      style={{
        position: "absolute",
        top: zone.top,
        [side]: side === "left" ? zone.left : 64 * u,
        maxWidth: 520 * u,
        background: theme.surface,
        borderRadius: 999,
        padding: `${8 * u}px ${18 * u}px`,
        color: theme.text,
        fontFamily: theme.fontFamily,
        fontSize: 26 * u,
        fontWeight: 700,
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
        opacity,
      }}
    >
      {text}
    </div>
  );
};

export const ClipCtaCard: React.FC<{ text: string; handle?: string; theme: ClipThemeTokens; zone: ClipSafeZone }> = ({
  text,
  handle,
  theme,
  zone,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: theme.damping, stiffness: theme.stiffness } });
  const u = zone.u;
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", pointerEvents: "none" }}>
      <div
        style={{
          marginBottom: zone.portrait ? 380 * u : 0,
          maxWidth: 820 * u,
          background: theme.surface,
          border: `${2 * u}px solid ${theme.border}`,
          borderRadius: 30 * u,
          padding: `${28 * u}px ${36 * u}px`,
          textAlign: "center",
          fontFamily: theme.fontFamily,
          boxShadow: `0 ${20 * u}px ${50 * u}px ${theme.glow}`,
          opacity: enter,
          transform: `scale(${interpolate(enter, [0, 1], [0.9, 1])})`,
        }}
      >
        <div style={{ color: theme.text, fontSize: 50 * u, fontWeight: 800, lineHeight: 1.2 }}>{text}</div>
        {handle ? (
          <div style={{ color: theme.secondary, fontSize: 34 * u, fontWeight: 700, marginTop: 12 * u }}>{handle}</div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
