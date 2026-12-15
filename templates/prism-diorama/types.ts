export type StageId =
  | "rainy-window"
  | "warm-cafe"
  | "glass-office"
  | "quiet-balcony"
  | "dawn-horizon"
  | "starting-track"
  | "suburban-street"
  | "night-station"
  | "river-bridge"
  | "rooftop-stars";

export type LightingPresetId =
  | "midnight-rain"
  | "amber-cafe"
  | "storm-indigo"
  | "golden-dawn"
  | "studio-paper"
  | "twilight-rose"
  | "moonlit-teal";

export type CameraRigId =
  | "wide-diorama"
  | "medium-hero"
  | "two-shot"
  | "over-shoulder"
  | "slow-orbit-rise"
  | "closeup-emotion"
  | "dolly-push-in"
  | "crane-reveal";

export type FigurePoseId =
  | "quiet-stand"
  | "seated-slump"
  | "laugh-chat"
  | "look-window"
  | "reach-warmth"
  | "listen-close";

export type FigureMoodId = "calm" | "masked-smile" | "weary" | "hopeful";

export type HairStyleId = "parted" | "bob" | "wavy" | "short-crop" | "ponytail";

export type OutfitId = "trench-coat" | "hoodie" | "cardigan" | "blazer" | "sweater";

export type AccessoryId = "none" | "scarf" | "glasses" | "backpack";

export interface DioramaCharacterSpec {
  id: string;
  role: "hero" | "companion" | "crowd";
  x: number;
  y?: number;
  z: number;
  facingY?: number; // radians
  coatColor: string;
  scarfColor?: string;
  hairColor?: string;
  hairStyle?: HairStyleId;
  outfit?: OutfitId;
  accessory?: AccessoryId;
  pose: FigurePoseId;
  mood: FigureMoodId;
  scale?: number;
}

export interface DioramaScenePlan {
  beatTag: string;
  startFrame: number;
  durationInFrames: number;
  stage: StageId;
  lighting: LightingPresetId;
  camera: CameraRigId;
  weather?: "none" | "rain" | "dust" | "embers";
  /** Optional per-scene optical depth-of-field bokeh override (inherits plan.cinematicDof when omitted). */
  cinematicDof?: boolean;
  characters: DioramaCharacterSpec[];
}

export interface StoryWord {
  text: string;
  startMs: number;
  endMs: number;
}

export interface DioramaVideoPlan {
  openingTitle: string;
  narrationFile: string;
  ambientBgmFile?: string | null;
  /** BGM gain. Beds from generate_tts.py / mix_bgm.py are pre-leveled and pre-ducked: keep 1 (default). */
  bgmVolume?: number;
  brandHandle?: string;
  accentColor?: string;
  highlightKeywords?: string[];
  /** Automatically split beats longer than 8s (240 frames) into 2 complementary camera angles (default: true). */
  autoSplitLongBeats?: boolean;
  /** Optional zero-dependency optical lens bokeh + peripheral depth-of-field on intimate shots (default: false). */
  cinematicDof?: boolean;
  scenes: DioramaScenePlan[];
  captions: StoryWord[];
}
