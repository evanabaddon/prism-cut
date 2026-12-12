import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  OffthreadVideo,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Prism3DVisual, type Visual3DKind } from "./Prism3DVisuals";

export interface HookColdOpenProps {
  /** Path to source podcast/talking-head clip inside public/ */
  videoFile: string;
  /** Path to generated -14 LUFS hook voiceover inside public/ (e.g. "audio/hook-tts.wav") */
  hookAudioFile: string;
  /** Bold punchy headline displayed during the 2-4s cold-open */
  headline: string;
  /** Optional eyebrow topic tag (story-driven, never meta-labels like "HOOK"!) */
  eyebrow?: string;
  /** "teaser-clip" plays a muted/low-vol zoomed climax preview; "freeze-hook" holds & zooms a punchy frame */
  visualStyle?: "teaser-clip" | "freeze-hook";
  /** Frame in source video to preview as the silent teaser backdrop */
  teaserStartFrame?: number;
  /** Optional horizontal crop focus (0..1) matching speaker position */
  cropCenterXNorm?: number;
  /** Optional Three.js 3D visual floating above the hook headline */
  visual3DKind?: Visual3DKind;
  primaryColor?: string;
  secondaryColor?: string;
  /** Optional SFX file played right at the cut into the main speaker (e.g. "sfx/whoosh.wav") */
  transitionSfxFile?: string;
}

/**
 * Optional 2-4s Viral TTS Hook Cold-Open (place inside <Sequence from={0} durationInFrames={introFrames}>).
 * Pair with `sync_timeline.py --intro-json src/data/hook-tts.json` so the main podcast <Sequence from={introFrames}>
 * and all captions/3D cues stay 100% synced!
 */
export const HookColdOpen: React.FC<HookColdOpenProps> = ({
  videoFile,
  hookAudioFile,
  headline,
  eyebrow,
  visualStyle = "teaser-clip",
  teaserStartFrame = 300,
  cropCenterXNorm = 0.5,
  visual3DKind,
  primaryColor = "#FF6B00",
  secondaryColor = "#FDE68A",
  transitionSfxFile = "sfx/whoosh.wav",
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames, width } = useVideoConfig();
  const s = width / 720;

  const zoom = interpolate(frame, [0, durationInFrames], [1.06, 1.18], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });

  const cardEnter = interpolate(frame, [0, Math.round(0.32 * fps)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });

  const flashOut = interpolate(
    frame,
    [Math.max(0, durationInFrames - 6), durationInFrames],
    [0, 0.45],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const cxPct = Math.round(Math.max(15, Math.min(85, cropCenterXNorm * 100)));

  return (
    <AbsoluteFill style={{ backgroundColor: "#07080D", overflow: "hidden" }}>
      {/* Muted / low-volume dynamic teaser footage underneath the TTS narrator */}
      <AbsoluteFill style={{ scale: String(zoom), transformOrigin: "50% 42%" }}>
        <OffthreadVideo
          src={staticFile(videoFile)}
          trimBefore={teaserStartFrame}
          muted={visualStyle === "freeze-hook"}
          volume={visualStyle === "teaser-clip" ? 0.08 : 0}
          playbackRate={visualStyle === "freeze-hook" ? 0.05 : 1.0}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: `${cxPct}% 30%`,
            filter: "contrast(1.12) brightness(0.56) saturate(1.05)",
          }}
        />
      </AbsoluteFill>

      {/* Atmospheric vignette + legibility scrim */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle at 50% 42%, transparent 18%, rgba(5,6,12,0.72) 100%), linear-gradient(180deg, rgba(5,6,12,0.55) 0%, rgba(5,6,12,0.18) 38%, rgba(5,6,12,0.88) 100%)",
        }}
      />

      {/* Centered Bold Hook Visual + Headline */}
      <AbsoluteFill
        style={{
          justifyContent: "center",
          alignItems: "center",
          padding: `0 ${Math.round(48 * s)}px`,
          paddingBottom: Math.round(120 * s),
          gap: Math.round(18 * s),
          opacity: cardEnter,
          translate: `0px ${interpolate(cardEnter, [0, 1], [24 * s, 0])}px`,
        }}
      >
        {visual3DKind ? (
          <Prism3DVisual
            kind={visual3DKind}
            primaryColor={primaryColor}
            secondaryColor={secondaryColor}
            width={Math.round(340 * s)}
            height={Math.round(230 * s)}
          />
        ) : null}

        {eyebrow ? (
          <div
            style={{
              padding: `${Math.round(6 * s)}px ${Math.round(18 * s)}px`,
              borderRadius: 999,
              background: primaryColor,
              color: "#09090B",
              fontFamily: "'Segoe UI', system-ui, sans-serif",
              fontSize: Math.round(16 * s),
              fontWeight: 800,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
            }}
          >
            {eyebrow}
          </div>
        ) : null}

        <div
          style={{
            color: "#FFFFFF",
            fontFamily: "'Segoe UI', system-ui, sans-serif",
            fontSize: Math.round(42 * s),
            fontWeight: 900,
            lineHeight: 1.16,
            textAlign: "center",
            textShadow: "0 8px 32px rgba(0,0,0,0.92)",
          }}
        >
          {headline}
        </div>
      </AbsoluteFill>

      {/* Subtle bright cut flash right before handing over to the live speaker */}
      <AbsoluteFill
        style={{
          backgroundColor: secondaryColor,
          opacity: flashOut,
          pointerEvents: "none",
        }}
      />

      {/* Normalized -14 LUFS TTS Hook Narrator Audio */}
      <Audio src={staticFile(hookAudioFile)} volume={1.0} />

      {/* Crisp Transition SFX right at handoff */}
      {transitionSfxFile && durationInFrames > 14 ? (
        <Sequence from={Math.max(0, durationInFrames - 10)} durationInFrames={10}>
          <Audio src={staticFile(transitionSfxFile)} volume={0.28} />
        </Sequence>
      ) : null}
    </AbsoluteFill>
  );
};
