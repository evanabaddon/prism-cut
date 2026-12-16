import React from "react";
import { AbsoluteFill, Img, staticFile, useVideoConfig } from "remotion";
import { clipSafeZone, resolveClipTheme } from "./ClipTheme";
import type { ClipCoverProps } from "./types";

/**
 * Cover / thumbnail still: a frame from the clip under a readable headline. Without `frameFile` it
 * falls back to a type-only poster on the theme colours; it never invents imagery or text.
 */
export const PrismClipCover: React.FC<ClipCoverProps> = ({
  themePreset,
  layoutTemplate = "clean-modern",
  customPrimaryColor,
  customSecondaryColor,
  headline,
  highlightTail,
  subline,
  quote,
  eyebrow,
  frameFile,
  channelHandle,
}) => {
  const { width, height } = useVideoConfig();
  const theme = resolveClipTheme(themePreset, customPrimaryColor, customSecondaryColor);
  const zone = clipSafeZone(width, height);
  const u = zone.u;
  const landscape = width > height;
  const kinetic = layoutTemplate === "pop-kinetic";
  const editorial = layoutTemplate === "editorial-frame";
  const headSize = (landscape ? 100 : 112) * u * (editorial ? 0.86 : 1);
  const textStyle: React.CSSProperties = {
    fontFamily: theme.fontFamily,
    fontWeight: editorial ? 700 : 900,
    fontSize: headSize,
    lineHeight: 1.02,
    letterSpacing: kinetic ? -1 * u : 0,
    textTransform: kinetic ? "uppercase" : "none",
    color: theme.text,
    textShadow: "0 6px 30px rgba(0,0,0,0.55)",
    ...(kinetic ? { WebkitTextStroke: `${8 * u}px #0B0B0F`, paintOrder: "stroke fill" } : {}),
  };

  return (
    <AbsoluteFill style={{ backgroundColor: "#0B0B0F", overflow: "hidden" }}>
      {frameFile ? (
        <Img src={staticFile(frameFile)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      ) : (
        <AbsoluteFill
          style={{
            background: `radial-gradient(circle at 30% 25%, ${theme.glow} 0%, rgba(0,0,0,0) 55%), linear-gradient(160deg, #15151C 0%, #0B0B0F 70%)`,
          }}
        />
      )}
      <AbsoluteFill
        style={{
          background: landscape
            ? "linear-gradient(90deg, rgba(0,0,0,0.82) 0%, rgba(0,0,0,0.55) 45%, rgba(0,0,0,0) 75%)"
            : "linear-gradient(180deg, rgba(0,0,0,0) 30%, rgba(0,0,0,0.55) 55%, rgba(0,0,0,0.88) 100%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: zone.left,
          right: landscape ? width * 0.4 : zone.left,
          bottom: landscape ? zone.bottom + 40 * u : height * 0.2,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          gap: 18 * u,
        }}
      >
        {quote?.trim() ? (
          <div
            style={{
              position: "relative",
              maxWidth: landscape ? "100%" : 860 * u,
              marginBottom: 14 * u,
              background: "rgba(255,255,255,0.96)",
              color: "#111114",
              borderRadius: 26 * u,
              borderTopLeftRadius: 6 * u,
              padding: `${20 * u}px ${28 * u}px`,
              fontFamily: theme.fontFamily,
              fontWeight: 700,
              fontSize: (landscape ? 38 : 44) * u,
              lineHeight: 1.22,
              boxShadow: "0 12px 40px rgba(0,0,0,0.35)",
              borderLeft: `${8 * u}px solid ${theme.primary}`,
            }}
          >
            {`\u201C${quote.trim()}\u201D`}
          </div>
        ) : null}
        {eyebrow ? (
          <div
            style={{
              background: theme.primary,
              color: theme.activeText,
              borderRadius: 999,
              padding: `${8 * u}px ${22 * u}px`,
              fontFamily: theme.fontFamily,
              fontWeight: 800,
              fontSize: 30 * u,
              letterSpacing: 2 * u,
            }}
          >
            {eyebrow}
          </div>
        ) : null}
        <div style={textStyle}>
          {headline}
          {highlightTail ? (
            <span style={{ display: "block", color: kinetic ? theme.secondary : theme.primary }}>{highlightTail}</span>
          ) : null}
        </div>
        {subline ? (
          <div
            style={{
              fontFamily: theme.fontFamily,
              fontWeight: 600,
              fontSize: 40 * u,
              lineHeight: 1.25,
              color: "rgba(255,255,255,0.88)",
              maxWidth: 900 * u,
            }}
          >
            {subline}
          </div>
        ) : null}
      </div>
      {channelHandle ? (
        <div
          style={{
            position: "absolute",
            right: zone.left,
            top: landscape ? zone.top : zone.top - 60 * u,
            fontFamily: theme.fontFamily,
            fontWeight: 700,
            fontSize: 30 * u,
            color: "rgba(255,255,255,0.9)",
            background: "rgba(0,0,0,0.35)",
            borderRadius: 999,
            padding: `${8 * u}px ${18 * u}px`,
          }}
        >
          {channelHandle}
        </div>
      ) : null}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 10 * u,
          background: `linear-gradient(90deg, ${theme.primary}, ${theme.secondary})`,
        }}
      />
    </AbsoluteFill>
  );
};
