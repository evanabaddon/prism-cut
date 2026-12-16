import React from "react";
import { AbsoluteFill, Audio, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { clipSafeZone, resolveClipTheme } from "./ClipTheme";
import {
  ClipCalloutCard,
  ClipCaptions,
  ClipCornerPill,
  ClipCtaCard,
  ClipHookBanner,
  ClipProgressBar,
} from "./ClipOverlays";
import type { ClipCallout, ClipSfxId, ClipStoryProps, ClipVisualCue } from "./types";

const SFX_FILE: Record<Exclude<ClipSfxId, "none">, string> = {
  pop: "sfx/pop.wav",
  ding: "sfx/ding.wav",
  bloop: "sfx/bloop.wav",
};
const SFX_VOLUME: Record<Exclude<ClipSfxId, "none">, number> = { pop: 0.26, ding: 0.24, bloop: 0.26 };

interface PlacedCallout extends ClipCallout {
  from: number;
  frames: number;
}

const TEASER_FLASH_FRAMES = 11;

/** White flash on the cut from the teaser into the clip's real opening. */
const TeaserFlash: React.FC = () => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 3, TEASER_FLASH_FRAMES], [0, 0.75, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return <AbsoluteFill style={{ backgroundColor: "#fff", opacity, pointerEvents: "none" }} />;
};

/** Resolves each callout to edited-timeline frames; cue-anchored callouts follow the spoken word. */
export function placeCallouts(callouts: ClipCallout[], cues: ClipVisualCue[], total: number): PlacedCallout[] {
  const placed: PlacedCallout[] = [];
  for (const callout of callouts) {
    let from = callout.startFrame;
    let frames = callout.durationInFrames;
    if (callout.cueId) {
      const cue = cues.find((c) => c.id === callout.cueId && c.matched);
      if (!cue || cue.startFrame === undefined || cue.endFrame === undefined) continue;
      from = cue.startFrame;
      frames = frames ?? cue.endFrame - cue.startFrame;
    }
    if (from === undefined || frames === undefined || from >= total) continue;
    placed.push({ ...callout, from: Math.max(0, from), frames: Math.max(1, Math.min(frames, total - from)) });
  }
  return placed;
}

export const PrismClipStory: React.FC<ClipStoryProps> = ({
  videoFile,
  themePreset,
  layoutTemplate,
  customPrimaryColor,
  customSecondaryColor,
  hookTitle,
  hookDurationSec = 2.5,
  callouts = [],
  punchZoomIntensity = 0.06,
  showProgressBar = true,
  wordsPerPage,
  channelHandle,
  sourceCreditText,
  ctaText,
  bgmFile,
  bgmVolume = 1,
  enableSfx = true,
  totalDurationInFrames,
  segments,
  captions,
  visualCues = [],
}) => {
  const { fps, width, height } = useVideoConfig();
  const theme = resolveClipTheme(themePreset, customPrimaryColor, customSecondaryColor);
  const zone = clipSafeZone(width, height);
  const teaserFrames = segments.find((seg) => seg.teaser)?.durationInFrames ?? 0;
  const hookFrames = Math.min(totalDurationInFrames - teaserFrames, Math.round(hookDurationSec * fps));
  const ctaFrames = Math.min(Math.round(2.5 * fps), Math.floor(totalDurationInFrames / 3));
  const creditFrames = Math.min(Math.round(5 * fps), totalDurationInFrames);
  const placed = placeCallouts(callouts, visualCues, totalDurationInFrames);
  const zoom = Math.max(0, Math.min(0.15, punchZoomIntensity));

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {segments.map((seg) => (
        <Sequence key={seg.index} from={seg.editedStartFrame} durationInFrames={seg.durationInFrames}>
          <AbsoluteFill style={{ overflow: "hidden" }}>
            <OffthreadVideo
              src={staticFile(videoFile)}
              trimBefore={seg.trimBeforeFrames}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                transform: `scale(${seg.punchZoom ? 1 + zoom : 1})`,
                transformOrigin: "50% 38%",
              }}
            />
          </AbsoluteFill>
        </Sequence>
      ))}

      {layoutTemplate === "editorial-frame" ? (
        <AbsoluteFill
          style={{ background: "radial-gradient(ellipse at 50% 42%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.45) 100%)" }}
        />
      ) : null}
      <AbsoluteFill
        style={{
          background: `linear-gradient(180deg, rgba(0,0,0,0) 55%, rgba(0,0,0,${zone.portrait ? 0.35 : 0.25}) 100%)`,
        }}
      />

      <ClipCaptions
        words={captions.filter((w) => !w.isHook)}
        layout={layoutTemplate}
        theme={theme}
        zone={zone}
        wordsPerPage={wordsPerPage}
      />

      {teaserFrames > 0 ? (
        <Sequence from={Math.max(0, teaserFrames - 3)} durationInFrames={TEASER_FLASH_FRAMES}>
          <TeaserFlash />
          {enableSfx ? <Audio src={staticFile("sfx/whoosh.wav")} volume={0.26} /> : null}
        </Sequence>
      ) : null}

      {hookTitle?.trim() && hookFrames > 0 ? (
        <Sequence from={teaserFrames} durationInFrames={hookFrames}>
          <ClipHookBanner text={hookTitle.trim()} theme={theme} zone={zone} />
          {enableSfx ? <Audio src={staticFile("sfx/whoosh.wav")} volume={0.3} /> : null}
        </Sequence>
      ) : null}

      {placed.map((c, i) => (
        <Sequence key={`${c.from}-${i}`} from={c.from} durationInFrames={c.frames}>
          <ClipCalloutCard eyebrow={c.eyebrow} headline={c.headline} theme={theme} zone={zone} />
        </Sequence>
      ))}
      {enableSfx
        ? placed.map((c, i) => {
            const sfx = c.sfx ?? "pop";
            return sfx === "none" ? null : (
              <Sequence key={`sfx-${c.from}-${i}`} from={c.from}>
                <Audio src={staticFile(SFX_FILE[sfx])} volume={SFX_VOLUME[sfx]} />
              </Sequence>
            );
          })
        : null}

      {sourceCreditText?.trim() ? (
        <Sequence from={0} durationInFrames={creditFrames}>
          <ClipCornerPill text={sourceCreditText.trim()} side="left" theme={theme} zone={zone} fadeOutAtFrame={creditFrames} />
        </Sequence>
      ) : null}
      {channelHandle?.trim() ? <ClipCornerPill text={channelHandle.trim()} side="right" theme={theme} zone={zone} /> : null}

      {ctaText?.trim() && ctaFrames > 0 ? (
        <Sequence from={totalDurationInFrames - ctaFrames} durationInFrames={ctaFrames}>
          <ClipCtaCard text={ctaText.trim()} handle={channelHandle?.trim()} theme={theme} zone={zone} />
        </Sequence>
      ) : null}

      {showProgressBar ? <ClipProgressBar theme={theme} zone={zone} /> : null}
      {bgmFile ? <Audio src={staticFile(bgmFile)} volume={bgmVolume} /> : null}
    </AbsoluteFill>
  );
};
