import React from "react";
import { Composition, Still } from "remotion";
import { PrismCasefileCover, PrismCasefileStory } from "./casefile/PrismCasefileEngine";
import type { CasefileCoverProps, CasefileVideoPlan } from "./casefile/types";
import { PrismDioramaStory } from "./diorama/PrismDioramaEngine";
import { PrismDioramaCover, type DioramaCoverProps } from "./diorama/PrismDioramaCover";
import type { DioramaVideoPlan } from "./diorama/types";
import { Prism3DVisual } from "./prism3d/Prism3DVisuals";
import { PrismClipStory } from "./clip/PrismClipEngine";
import { PrismClipCover } from "./clip/PrismClipCover";
import type { ClipCoverProps, ClipTimeline, ClipVideoPlan } from "./clip/types";
import casefileJson from "../fixtures/casefile.plan.json";
import clipJson from "../fixtures/clip.plan.json";
import clipTimelineJson from "../fixtures/clip.timeline.json";
import dioramaJson from "../fixtures/diorama.plan.json";

const FPS = 30;

// Same pattern users follow: a JSON plan validated by scripts/validate_plan.py, typed at import.
const casefilePlan = casefileJson as CasefileVideoPlan;
const dioramaPlan = dioramaJson as DioramaVideoPlan;
const clipPlan = clipJson as ClipVideoPlan;
const clipTimeline = clipTimelineJson as ClipTimeline;

const planFrames = (scenes: Array<{ startFrame: number; durationInFrames: number }>) =>
  Math.max(...scenes.map((s) => s.startFrame + s.durationInFrames));

const casefileCover: CasefileCoverProps = {
  coverStyle: "evidence-board",
  visualStyle: "cold-archive",
  headline: "Jejak Terakhir di",
  highlightTail: "Stasiun Tugu",
  subline: "Pukul 02.14, lalu ia menghilang.",
  caseDateline: "YOGYAKARTA • 14 NOV 1998",
  cards: [
    { id: "saksi", label: "Saksi #2", icon: "person", x: 30, y: 34 },
    { id: "tiket", label: "Tiket Kereta", icon: "document", x: 68, y: 52, highlight: true },
  ],
  links: [["saksi", "tiket"]],
};

const dioramaCover: DioramaCoverProps = {
  headline: "Hujan yang",
  highlightTail: "Tidak Pernah Reda",
  subline: "Tentang menunggu yang terlalu lama.",
  stage: "rainy-window",
  lighting: "midnight-rain",
  weather: "rain",
  characters: dioramaPlan.scenes[0].characters,
};

const CasefileStory: React.FC = () => <PrismCasefileStory {...casefilePlan} />;
const CasefileCover: React.FC = () => <PrismCasefileCover {...casefileCover} />;
const CasefileFrontpage: React.FC = () => <PrismCasefileCover {...casefileCover} coverStyle="archive-frontpage" heroImageSrc="evidence/hero.png" />;
const CasefilePoster: React.FC = () => <PrismCasefileCover {...casefileCover} coverStyle="fullbleed-poster" />;
const CasefileBoardNoCards: React.FC = () => <PrismCasefileCover {...casefileCover} cards={undefined} links={undefined} />;
const DioramaStory: React.FC = () => <PrismDioramaStory {...dioramaPlan} />;
const DioramaCover: React.FC = () => <PrismDioramaCover {...dioramaCover} />;
const clipCover: ClipCoverProps = {
  themePreset: clipPlan.themePreset,
  layoutTemplate: "pop-kinetic",
  headline: "3 Langkah Biar Video",
  highlightTail: "Kamu Rapi",
  eyebrow: "PODCAST CONTOH",
  frameFile: "clip/cover-frame.jpg",
  channelHandle: clipPlan.channelHandle,
};

const ClipStory: React.FC = () => <PrismClipStory {...clipPlan} {...clipTimeline} />;
const ClipStoryKinetic: React.FC = () => <PrismClipStory {...clipPlan} {...clipTimeline} layoutTemplate="pop-kinetic" themePreset="citrus-pulse" />;
const ClipStoryEditorial: React.FC = () => <PrismClipStory {...clipPlan} {...clipTimeline} layoutTemplate="editorial-frame" themePreset="noir-dossier" />;
const ClipCover: React.FC = () => <PrismClipCover {...clipCover} quote="Rekam dulu, rapikan belakangan." />;
const ClipCoverType: React.FC = () => <PrismClipCover {...clipCover} frameFile={null} layoutTemplate="editorial-frame" subline="Tanpa aplikasi mahal." />;
const Visual3D: React.FC = () => <Prism3DVisual kind="bar-chart" values={[0.3, 0.55, 0.8, 0.62]} />;

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="CasefileVertical"
      component={CasefileStory}
      durationInFrames={planFrames(casefilePlan.scenes)}
      fps={FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="CasefileWide"
      component={CasefileStory}
      durationInFrames={planFrames(casefilePlan.scenes)}
      fps={FPS}
      width={1920}
      height={1080}
    />
    <Still id="CasefileCover" component={CasefileCover} width={1080} height={1920} />
    <Still id="CasefileFrontpageVertical" component={CasefileFrontpage} width={1080} height={1920} />
    <Still id="CasefileFrontpageThumb" component={CasefileFrontpage} width={1280} height={720} />
    <Still id="CasefilePosterVertical" component={CasefilePoster} width={1080} height={1920} />
    <Still id="CasefilePosterThumb" component={CasefilePoster} width={1280} height={720} />
    <Still id="CasefileBoardNoCards" component={CasefileBoardNoCards} width={1080} height={1920} />
    <Composition
      id="DioramaVertical"
      component={DioramaStory}
      durationInFrames={planFrames(dioramaPlan.scenes)}
      fps={FPS}
      width={1080}
      height={1920}
    />
    <Still id="DioramaCover" component={DioramaCover} width={1080} height={1920} />
    <Composition id="Visual3D" component={Visual3D} durationInFrames={90} fps={FPS} width={1080} height={1080} />
    <Composition id="ClipVertical" component={ClipStory} durationInFrames={clipTimeline.totalDurationInFrames} fps={FPS} width={1080} height={1920} />
    <Composition id="ClipWide" component={ClipStoryKinetic} durationInFrames={clipTimeline.totalDurationInFrames} fps={FPS} width={1920} height={1080} />
    <Composition id="ClipSquare" component={ClipStoryEditorial} durationInFrames={clipTimeline.totalDurationInFrames} fps={FPS} width={1080} height={1080} />
    <Still id="ClipCover" component={ClipCover} width={1080} height={1920} />
    <Still id="ClipCoverType" component={ClipCoverType} width={1080} height={1920} />
    <Still id="ClipThumb" component={ClipCover} width={1280} height={720} />
  </>
);
