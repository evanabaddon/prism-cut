---
name: prism-cut
description: >-
  Hybrid short-form video editing workflow and multi-theme motion design pack
  built on Remotion and FFmpeg. Use when the user asks to edit short-form videos
  (TikTok, Reels, YouTube Shorts, 9:16), auto-cut silence/dead air from
  talking-head footage, add dynamic word-level captions, punch-in zooms,
  callout cards, B-roll cutaways, and sound effects, or customize video color
  themes and layout templates.
---

# Prism Cut — Multi-Theme Hybrid Short-Form Video Editing Skill

End-to-end agentic video editing workflow combining **talking-head footage**
(adaptive auto-cut silence + punch-in zooms + synchronized word-by-word captions)
with **motion graphics overlays** (hook banners, callout cards, B-roll cutaways,
progress bars) and **tactile sound design**, featuring **selectable color themes,
layout templates, and full custom hex overrides**.

> Always pair this skill with the installed Remotion skills (`remotion-best-practices`,
> `remotion-create`, `remotion-captions`, `remotion-markup`, `remotion-interactivity`,
> `remotion-studio`, `remotion-render`) instead of duplicating Remotion fundamentals.

---

## Step 1: Intake, Theme & Template Selection

Before writing code, confirm (or state smart defaults if the user wants fast execution):

1. **Source Media & Canvas**
   - Raw talking-head clip(s) and optional B-roll clips (copied into `public/`).
   - Default canvas: `1080x1920` (9:16 vertical, 30 fps). Also supports `1920x1080` (16:9) and `1080x1080` (1:1).
2. **Color Theme Preset (or Custom Hex Colors)**
   Present or select from the built-in presets in
   [Themes & Templates](./references/themes-and-templates.md):
   - `citrus-pulse` — Vibrant warm orange & amber (`#FF6B00` / `#FFB300`), crisp white text, energetic punchy feel.
   - `emerald-bounce` — Fresh emerald & lime (`#10B981` / `#A3E635`), smooth rubbery bounce, modern tech/lifestyle vibe.
   - `cobalt-spark` — Sharp electric blue & cyan (`#2563EB` / `#38BDF8`), clean SaaS / AI / creator explainer aesthetic.
   - `crimson-noir` — Deep high-contrast dark grade with crimson accents (`#E11D48` / `#FB7185`), dramatic storytelling tone.
   - `violet-neon` — Vivid violet & magenta (`#7C3AED` / `#EC4899`), bold creative / gaming / trend-forward look.
   - `monochrome-clean` — Crisp white/zinc editorial contrast (`#FFFFFF` / `#18181B`), clean minimalist iPhone feel.
   - `custom` — Any user-supplied hex colors (`primaryColor`, `secondaryColor`, `textColor`, `surfaceColor`) overriding the base preset.
3. **Layout Template**
   - `clean-modern` *(default)* — Full-bleed talking-head, pill-highlighted bottom captions, sleek top hook badge, clean floating callouts.
   - `pop-kinetic` — Bold thick-outline bouncy captions, energetic punch-in cuts, floating stat/keyword badges.
   - `split-broll` — Framed B-roll cutaway cards or split-screen overlays while preserving underlying speech audio.
   - `editorial-frame` — Subtle color grade + vignette, refined lower-third callout cards, smooth restrained motion.

Always expose **theme preset, layout template, and custom hex color overrides** in the
composition's **Zod schema (`defaultProps`)** so the user can switch presets or tweak
any color live inside Remotion Studio without editing code.

---

## Step 2: Bootstrap the Remotion Project

- If no Remotion project exists yet, load the `remotion-create` skill and scaffold the project.
- Install required packages using `npx remotion add` (never raw `npm install` for `@remotion/*`):
  ```bash
  npx remotion add @remotion/media @remotion/captions @remotion/transitions @remotion/effects @remotion/google-fonts zod
  ```
- Place user media inside `public/` (e.g., `public/raw.mp4`) and reference all local files via `staticFile()`.

---

## Step 3: Analyze Media & Auto-Cut Silence (Dead Air)

Run the bundled adaptive silence detector (uses FFmpeg EBU R128 `loudnorm` + `silencedetect` + `ffprobe`):

```bash
python "<SKILL_DIR>/scripts/detect_cuts.py" "public/raw.mp4" --min-silence 0.45 --pad-before 0.08 --pad-after 0.10 --fps 30 --out "src/data/cuts.json"
```

*(Replace `<SKILL_DIR>` with the folder containing this `SKILL.md`.)*

- Inspect `src/data/cuts.json`:
  - Confirm speech segments are clean (no clipped syllables, no multi-second dead air).
  - If quiet speech was cut, re-run with `--threshold-offset -4`. If pauses remain, re-run with `--threshold-offset 3`.
  - If the user prefers no auto-cut, keep one full-length segment.

---

## Step 4: Transcribe & Prepare Word-Level Captions

1. Load the `remotion-captions` skill (`transcribe-captions.md` or `import-srt-captions.md`).
2. Generate `Caption[]` JSON aligned to **original source timestamps** (`startMs`, `endMs`, `timestampMs`).
3. Partition captions per cut segment while keeping timestamps relative to the source media when nested inside each `<TransitionSeries.Sequence trimBefore={...}>` (per `remotion-markup/video-editing.md`).
4. Mark 3–6 **emphasis beats** (opening hook, stats/numbers, key points, CTA) for:
   - Accent-colored caption highlights
   - Floating `CalloutCard`, `HookBanner`, or `BrollCutaway` overlays
   - Punch-in zoom (`scale` `1.0` -> `1.07`) and SFX accents

---

## Step 5: Prepare Sound Effects (SFX)

Use either or both:
- **Remotion built-in SFX URLs** (online): see `remotion-markup/sfx.md` (`whoosh.wav`, `whip.wav`, `switch.wav`, `mouse-click.wav`, `ding.wav`, `shutter-modern.wav`).
- **Offline synthesized SFX** (zero external downloads or paid packs): generate clean royalty-free WAV cues directly into `public/sfx/`:
  ```bash
  python "<SKILL_DIR>/scripts/generate_sfx.py" --out-dir "public/sfx"
  ```
  Generates `pop.wav`, `bloop.wav`, `whoosh.wav`, `ding.wav`, and `click.wav`.

Keep SFX subtle (`volume={0.22}` to `0.35`) so voice stays crisp and dominant, and duck BGM (`volume={0.08}` to `0.14`).

---

## Step 6: Build the Editable Hybrid Composition

Load `remotion-markup` and `remotion-interactivity` before authoring TSX. Follow these structural rules:

1. **Theme & Template System (`src/theme.ts`)**: Use the Zod schema and preset resolver in [Themes & Templates](./references/themes-and-templates.md).
2. **Timeline Structure**:
   - Use `<TransitionSeries>` for consecutive auto-cut speech clips so adjusting one cut repositions later clips cleanly.
   - Keep `<Video>` and shot-synced `<PrismCaptions>` inside the same `<TransitionSeries.Sequence trimBefore={...} durationInFrames={...}>` so captions never drift.
   - Put persistent overlays (progress bar, handle), opening `<HookBanner>`, `<CalloutCard>` beats, `<BrollCutaway>` overlays, SFX cues, and BGM on dedicated named `<Track>` / `<Sequence>` layers.
   - When displaying a B-roll cutaway over talking-head footage, keep the talking-head voice audio active underneath.
3. **Remotion 4 Markup Compliance**:
   - Import `<Video>` and `<Audio>` from `@remotion/media`.
   - Keep `useCurrentFrame()` isolated inside leaf components (captions, callouts, progress bar) rather than re-rendering the entire composition tree.
   - Drive all motion with inline `interpolate()` + `Easing.spring()` / `Easing.bezier()` using CSS `scale`, `translate`, `rotate` shorthands (no CSS transitions/animations).
   - Respect 9:16 TikTok/Reels/Shorts UI safe zones (keep captions & callouts clear of the bottom `340px`, top `180px`, and right `140px`).
4. **Component Blueprints**: Follow [Components & SFX Guide](./references/components-and-sfx.md) for `PrismCaptions`, `HookBanner`, `CalloutCard`, `BrollCutaway`, and `ProgressBar`.

---

## Step 7: Preview, Validate & Export

1. **Typecheck**: Run `npx tsc --noEmit` to ensure zero TypeScript errors.
2. **Open Preview**: Load `remotion-best-practices` / `remotion-studio` and start `npx remotion studio` so the user can preview the edit and live-switch `themePreset`, `layoutTemplate`, or custom hex colors in Studio's props panel.
3. **Visual Spot-Check**:
   - Audio-to-caption sync across every auto-cut seam
   - 9:16 safe-zone clearance for captions, hook banner, and callouts
   - Readable contrast between active highlight color and video background
   - Natural cut pacing without clipped words
4. **Render (Only When Requested)**: Only invoke `npx remotion render` (via `remotion-render`) when the user explicitly asks to export/render the final MP4.
