// Minimal agent-authored composition used by dev/check.sh --e2e to drive the prism.py clip engine.
import React from "react";
import { AbsoluteFill, Audio, Composition, OffthreadVideo, Sequence, Still, staticFile, useCurrentFrame } from "remotion";
import timeline from "./data/timeline-synced.json";

type Word = { text: string; startFrame: number; endFrame: number };
const words = timeline.captions as Word[];

const Captions: React.FC = () => {
  const frame = useCurrentFrame();
  const idx = words.findIndex((w) => frame >= w.startFrame && frame < w.endFrame);
  if (idx < 0) return null;
  const page = words.slice(idx - (idx % 3), idx - (idx % 3) + 3);
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 420 }}>
      <div style={{ fontFamily: "Inter, sans-serif", fontSize: 72, fontWeight: 800, color: "white", textShadow: "0 4px 18px rgba(0,0,0,0.8)" }}>
        {page.map((w) => (
          <span key={w.startFrame} style={{ color: w === words[idx] ? "#FFB300" : "white" }}>{w.text}</span>
        ))}
      </div>
    </AbsoluteFill>
  );
};

const Story: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "black" }}>
    {timeline.segments.map((seg) => (
      <Sequence key={seg.index} from={seg.editedStartFrame} durationInFrames={seg.durationInFrames}>
        <OffthreadVideo src={staticFile("raw-clean.mp4")} trimBefore={seg.trimBeforeFrames} />
      </Sequence>
    ))}
    <Audio src={staticFile("audio/bgm-bed.wav")} />
    <Captions />
  </AbsoluteFill>
);

const Cover: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#111", justifyContent: "center", alignItems: "center" }}>
    <div style={{ fontFamily: "Inter, sans-serif", fontSize: 96, fontWeight: 900, color: "white", textAlign: "center", padding: 80 }}>
      Tiga Langkah <span style={{ color: "#FFB300" }}>Video Rapi</span>
    </div>
  </AbsoluteFill>
);

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Story" component={Story} durationInFrames={timeline.totalDurationInFrames} fps={30} width={1080} height={1920} />
    <Still id="Cover" component={Cover} width={1080} height={1920} />
  </>
);
