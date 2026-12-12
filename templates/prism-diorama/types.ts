export type StageId =
  | "rainy-window"
  | "warm-cafe"
  | "glass-office"
  | "quiet-balcony"
  | "dawn-horizon";

export type LightingPresetId =
  | "midnight-rain"
  | "amber-cafe"
  | "storm-indigo"
  | "golden-dawn"
  | "studio-paper";

export type CameraRigId =
  | "wide-diorama"
  | "medium-hero"
  | "two-shot"
  | "over-shoulder"
  | "slow-orbit-rise";

export type FigurePoseId =
  | "quiet-stand"
  | "seated-slump"
  | "laugh-chat"
  | "look-window"
  | "reach-warmth"
  | "listen-close";

export type FigureMoodId = "calm" | "masked-smile" | "weary" | "hopeful";

export interface DioramaCharacterSpec {
  id: string;
  role: "hero" | "companion" | "crowd";
  x: number;
  y?: number;
  z: number;
  facingY?: number; // radians
  coatColor: string;
  scarfColor?: string;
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
  brandHandle?: string;
  accentColor?: string;
  highlightKeywords?: string[];
  scenes: DioramaScenePlan[];
  captions: StoryWord[];
}
