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
  /** Emphasize this card with crimson pin & warm highlight border */
  highlight?: boolean;
}

export interface EvidenceBoardSceneData {
  kind: "evidence-board";
  heading?: string;
  cards: EvidenceCardSpec[];
  /** Pairs of card IDs connected by animated red yarn strings */
  links: Array<[string, string]>;
}

export interface RedactedLineSpec {
  /** Leading plain text */
  before?: string;
  /** Text revealed from under black censor bar or highlighted */
  focus: string;
  /** Trailing plain text */
  after?: string;
  /** "unredact" slides black censor bar away; "highlight" sweeps amber/red marker */
  mode?: "unredact" | "highlight";
}

export interface RedactedDocSceneData {
  kind: "redacted-doc";
  /** Story-specific archive header (e.g. "ARSIP • 1998") */
  docRef: string;
  dateLabel?: string;
  subject: string;
  lines: RedactedLineSpec[];
  /** Optional translucent crimson ink stamp slammed near the end (e.g. "HILANG", "TERTUTUP") */
  stamp?: string;
}

export interface RadarPinSpec {
  id: string;
  label: string;
  coords?: string;
  /** Normalized map position (15..85 percent) */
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
  /** Pairs of pin IDs connected by animated dashed tactical route */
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
  /** Archival photograph or news clipping in public/ (e.g. "evidence/kampung.jpg") */
  imageSrc: string;
  /** Story-specific archive tab label (e.g. "CERITA RAKYAT JAWA") */
  archiveLabel?: string;
  /** Bold editorial headline printed on the Polaroid/clipping bottom border */
  headline: string;
  /** Optional supporting documentary note */
  note?: string;
  /** Optional translucent stamp (e.g. "MITOS JAWA") */
  stamp?: string;
}

export type CasefileSceneData =
  | EvidenceBoardSceneData
  | RedactedDocSceneData
  | RadarMapSceneData
  | TimelineLogSceneData
  | PhotoDossierSceneData;

export interface CasefileScenePlan {
  beatTag: string;
  startFrame: number;
  durationInFrames: number;
  /** Optional dramatic SFX cue on scene entry */
  sfx?: "none" | "boom" | "shutter" | "typewriter";
  data: CasefileSceneData;
}

export interface CasefileWord {
  text: string;
  startMs: number;
  endMs: number;
}

export interface CasefileVideoPlan {
  openingTitle: string;
  /** Optional subtle story-specific top-left date/archive line (e.g. "14 NOV 1998") */
  caseDateline?: string;
  narrationFile: string;
  ambientBgmFile?: string | null;
  brandHandle?: string;
  accentColor?: string;
  secondaryColor?: string;
  highlightKeywords?: string[];
  /** Enable subtle investigative SFX (requires public/sfx/boom.wav, shutter.wav, typewriter.wav) */
  enableSfx?: boolean;
  scenes: CasefileScenePlan[];
  captions: CasefileWord[];
}

export interface CasefileCoverProps {
  headline: string;
  highlightTail: string;
  subline: string;
  /** Story-specific archive date or location (e.g. "JAKARTA • 1998") */
  caseDateline?: string;
  accentColor?: string;
  secondaryColor?: string;
  cards?: EvidenceCardSpec[];
  links?: Array<[string, string]>;
}
