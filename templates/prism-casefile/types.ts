import type { CasefileVisualStyleId } from "./CasefileThemes";

export type { CasefileVisualStyleId } from "./CasefileThemes";

export type EvidenceIconId =
  | "fingerprint"
  | "document"
  | "person"
  | "building"
  | "signal"
  | "location"
  | "clock"
  | "vault";

export interface EvidenceCardSpec {
  id: string;
  label: string;
  caption?: string;
  /** Optional short story tag like "02:14 WIB" or "SAKSI #2" */
  tag?: string;
  icon?: EvidenceIconId;
  /** Optional local photo in public/ (e.g. "evidence/photo-1.jpg") */
  imageSrc?: string;
  /** Normalized board position (0..100 percent) */
  x: number;
  y: number;
  /** Tilt in degrees (-10..10) */
  rotate?: number;
  /** Emphasize this card with accent pin & warm highlight border */
  highlight?: boolean;
}

export interface EvidenceBoardSceneData {
  kind: "evidence-board";
  heading?: string;
  cards: EvidenceCardSpec[];
  /** Pairs of card IDs connected by animated red/accent yarn strings */
  links: Array<[string, string]>;
}

export interface RedactedLineSpec {
  before?: string;
  focus: string;
  after?: string;
  /** "unredact" slides black censor bar away; "highlight" sweeps marker */
  mode?: "unredact" | "highlight";
}

export interface RedactedDocSceneData {
  kind: "redacted-doc";
  docRef: string;
  dateLabel?: string;
  subject: string;
  lines: RedactedLineSpec[];
  stamp?: string;
}

export interface RadarPinSpec {
  id: string;
  label: string;
  coords?: string;
  x: number;
  y: number;
  primary?: boolean;
}

export interface RadarMapSceneData {
  kind: "radar-map";
  regionLabel: string;
  coordsReadout?: string;
  distanceNote?: string;
  pins: RadarPinSpec[];
  routes?: Array<[string, string]>;
}

export interface TimelineEntrySpec {
  time: string;
  title: string;
  detail: string;
  critical?: boolean;
}

export interface TimelineLogSceneData {
  kind: "timeline-log";
  heading: string;
  entries: TimelineEntrySpec[];
}

export interface PhotoDossierSceneData {
  kind: "photo-dossier";
  imageSrc: string;
  archiveLabel?: string;
  headline: string;
  note?: string;
  stamp?: string;
}

/** NEW v2.0: Full-bleed atmospheric 9:16 cinema photo with Ken Burns parallax & floating dust */
export interface FullbleedCinemaSceneData {
  kind: "fullbleed-cinema";
  imageSrc: string;
  eyebrow?: string;
  headline: string;
  subline?: string;
  motion?: "zoom-in" | "zoom-out" | "pan-left" | "pan-right";
}

/** NEW v2.0: Dynamic multi-photo archival collage / stacked clippings (great for 2-4 local photos!) */
export interface PhotoCollageItem {
  imageSrc: string;
  label: string;
  tag?: string;
}

export interface PhotoCollageSceneData {
  kind: "photo-collage";
  heading?: string;
  photos: PhotoCollageItem[];
}

/** NEW v2.0: Split-screen comparison (e.g. MITOS vs FAKTA, DULU vs SEKARANG, TEORI A vs B) */
export interface SplitPanelSpec {
  badge: string;
  title: string;
  detail: string;
  imageSrc?: string;
  icon?: EvidenceIconId;
  emphasize?: boolean;
}

export interface SplitCompareSceneData {
  kind: "split-compare";
  top: SplitPanelSpec;
  bottom: SplitPanelSpec;
  dividerLabel?: string;
}

/** NEW v2.0: Netflix-style monumental quote / key cultural term reveal over softly blurred backdrop photo */
export interface QuoteManuscriptSceneData {
  kind: "quote-manuscript";
  eyebrow?: string;
  quote: string;
  attribution?: string;
  backdropImageSrc?: string;
}

export type CasefileSceneData =
  | EvidenceBoardSceneData
  | RedactedDocSceneData
  | RadarMapSceneData
  | TimelineLogSceneData
  | PhotoDossierSceneData
  | FullbleedCinemaSceneData
  | PhotoCollageSceneData
  | SplitCompareSceneData
  | QuoteManuscriptSceneData;

export interface CasefileScenePlan {
  beatTag: string;
  startFrame: number;
  durationInFrames: number;
  sfx?: "none" | "boom" | "shutter" | "typewriter" | "whoosh";
  data: CasefileSceneData;
}

export interface CasefileWord {
  text: string;
  startMs: number;
  endMs: number;
}

export interface CasefileVideoPlan {
  openingTitle: string;
  /** Visual mood & era palette preset — rotate across episodes so no two videos feel identical! */
  visualStyle?: CasefileVisualStyleId;
  caseDateline?: string;
  narrationFile: string;
  ambientBgmFile?: string | null;
  brandHandle?: string;
  accentColor?: string;
  secondaryColor?: string;
  highlightKeywords?: string[];
  enableSfx?: boolean;
  scenes: CasefileScenePlan[];
  captions: CasefileWord[];
}

export type CasefileCoverStyleId =
  | "evidence-board"
  | "fullbleed-poster"
  | "archive-frontpage";

export interface CasefileCoverProps {
  /** Rotate cover layout across episodes: evidence-board | fullbleed-poster | archive-frontpage */
  coverStyle?: CasefileCoverStyleId;
  visualStyle?: CasefileVisualStyleId;
  headline: string;
  highlightTail: string;
  subline: string;
  caseDateline?: string;
  accentColor?: string;
  secondaryColor?: string;
  /** Used by fullbleed-poster & archive-frontpage covers */
  heroImageSrc?: string;
  /** Used by evidence-board cover */
  cards?: EvidenceCardSpec[];
  links?: Array<[string, string]>;
}
