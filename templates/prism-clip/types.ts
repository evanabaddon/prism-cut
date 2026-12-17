import type { ClipLayoutId, ClipThemePresetId } from "./ClipTheme";

export type { ClipLayoutId, ClipThemePresetId } from "./ClipTheme";

/** One spoken word on the EDITED timeline (sync_timeline.py `captions[]`). */
export interface ClipWord {
  text: string;
  startFrame: number;
  endFrame: number;
  /** Set by process_captions.py for numbers, currencies and --keywords. */
  emphasis?: boolean;
  isHook?: boolean;
  /** Spoken inside the cold-open teaser (a repeat of a later line). */
  teaser?: boolean;
}

/** One kept stretch of the source video (sync_timeline.py `segments[]`). */
export interface ClipSegment {
  index: number;
  trimBeforeFrames: number;
  durationInFrames: number;
  editedStartFrame: number;
  punchZoom?: boolean;
  /** The cold-open teaser: a later line played first, at frame 0. */
  teaser?: boolean;
}

/** A word-anchored cue from `sync_timeline.py --anchor "id:phrase:seconds"`. */
export interface ClipVisualCue {
  id: string;
  matched: boolean;
  startFrame?: number;
  endFrame?: number;
}

/** A line from later in the clip, in source ms of the working video (`teaser line` at the plan stage). */
export interface ClipTeaserWindow {
  startMs: number;
  endMs: number;
}

export interface ClipTimeline {
  totalDurationInFrames: number;
  segments: ClipSegment[];
  captions: ClipWord[];
  visualCues?: ClipVisualCue[];
}

export type ClipSfxId = "pop" | "ding" | "bloop" | "none";

/**
 * Floating key-point card. Place it either on an anchored cue (`cueId`, preferred: locked to the
 * exact spoken word) or on explicit edited-timeline frames.
 */
export interface ClipCallout {
  cueId?: string;
  startFrame?: number;
  durationInFrames?: number;
  /** Short accent pill, e.g. "LANGKAH 1", "+340%". */
  eyebrow?: string;
  /** 2-6 words the speaker actually says or clearly implies. */
  headline: string;
  sfx?: ClipSfxId;
}

/** Editorial choices only (src/data/plan.json); timing comes from timeline-synced.json. */
export interface ClipVideoPlan {
  /** Cleaned working video in public/, e.g. "raw-clean.mp4". */
  videoFile: string;
  themePreset: ClipThemePresetId;
  layoutTemplate: ClipLayoutId;
  customPrimaryColor?: string;
  customSecondaryColor?: string;
  /** Opening attention banner; omit to show none. */
  hookTitle?: string;
  hookDurationSec?: number;
  /** 1-5 s cold open replaying a stronger later line before the clip starts; for slow openings only. */
  teaser?: ClipTeaserWindow | null;
  /** Misheard caption words -> right spelling; prism.py applies them to the captions at the plan stage. */
  captionFixes?: Record<string, string>;
  callouts?: ClipCallout[];
  /** Extra scale on punch-in cuts (0-0.15, default 0.06). */
  punchZoomIntensity?: number;
  showProgressBar?: boolean;
  /** Words per caption page (1-6, default by layout). */
  wordsPerPage?: number;
  /** "@handle" shown once in a corner. */
  channelHandle?: string;
  /** e.g. "Source: Tirta PengPengPeng"; shown for the first seconds. */
  sourceCreditText?: string;
  /** Closing line over the last 2.5 s. */
  ctaText?: string;
  /** Pre-leveled, pre-ducked bed from mix_bgm.py; played once. */
  bgmFile?: string | null;
  bgmVolume?: number;
  enableSfx?: boolean;
}

export type ClipStoryProps = ClipVideoPlan & ClipTimeline;

export interface ClipCoverProps {
  themePreset: ClipThemePresetId;
  layoutTemplate?: ClipLayoutId;
  customPrimaryColor?: string;
  customSecondaryColor?: string;
  headline: string;
  /** Last words of the headline, drawn in the accent colour on their own line. */
  highlightTail?: string;
  subline?: string;
  /** Up to 12 words the speaker actually says, drawn as a speech card above the headline. */
  quote?: string;
  /** Content-driven pill, e.g. "PODCAST HIGHLIGHT" or the show name. Never tool/meta words. */
  eyebrow?: string;
  /** Still frame from the clip in public/, e.g. "cover-frame.jpg"; omit for a type-only cover. */
  frameFile?: string | null;
  channelHandle?: string;
}
