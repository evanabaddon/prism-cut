---
name: prism-cut
description: >-
  Hybrid video editing workflow and multi-theme motion design pack built on
  Remotion 4 and FFmpeg. Use when the user asks to edit talking-head or
  short-form videos (TikTok, Reels, YouTube Shorts, 9:16, 4:5, 1:1, 16:9),
  normalize voice audio to -14 LUFS, auto-cut silence and filler words, add
  dynamic or bilingual captions with keyword highlights, punch-in zooms,
  callout cards, B-roll cutaways, Text Behind Subject matting, animated stat
  counters, chapter progress bars, CTA end-cards, and offline sound effects,
  or customize video color themes and layout templates.
---

# Prism Cut — Multi-Theme Hybrid Video Editing Skill

End-to-end agentic video editing workflow combining **studio-cleaned talking-head
footage** (EBU R128 `-14 LUFS` voice cleanup + adaptive silence & filler-word
cutting + punch-in zooms + word-synced or bilingual captions) with **high-retention
motion graphics** (hook banners, callout cards, split-screen B-roll, Text Behind
Subject, animated stat counters, chapter bars, CTA end-cards) and **offline
tactile SFX**, with **selectable themes, templates, custom hex colors, and
multi-platform framing**.

> Always pair this skill with the installed Remotion skills (`remotion-best-practices`,
> `remotion-create`, `remotion-captions`, `remotion-markup`, `remotion-interactivity`,
> `remotion-studio`, `remotion-render`) instead of duplicating Remotion fundamentals.

---

## Step 1: Intake, Format, Theme & Template Selection

Before writing code, confirm (or state smart defaults if the user wants fast execution):

1. **Source Media & Target Formats**
   - Raw talking-head clip(s) and optional B-roll clips (copied into `public/`).
   - Canvas format(s): default `1080x1920` (`9:16` Shorts/Reels/TikTok @ 30 fps). Also supports multi-platform repurposing (`4:5` IG/LinkedIn Feed `1080x1350`, `1:1` Square `1080x1080`, `16:9` YouTube `1920x1080`). See [Multi-Platform & Bilingual](./references/multiplatform-and-bilingual.md).
2. **Color Theme Preset (or Custom Hex Colors)**
   See [Themes & Templates](./references/themes-and-templates.md) for exact tokens:
   - `citrus-pulse` — Vibrant warm orange & amber (`#FF6B00` / `#FFB300`), energetic snappy pop.
   - `emerald-bounce` — Fresh emerald & lime (`#10B981` / `#A3E635`), smooth rubbery bounce.
   - `cobalt-spark` — Sharp electric blue & cyan (`#2563EB` / `#38BDF8`), SaaS / AI explainer.
   - `crimson-noir` — Deep high-contrast dark grade with crimson glow (`#E11D48` / `#FB7185`).
   - `violet-neon` — Vivid violet & magenta (`#7C3AED` / `#EC4899`), bold trend-forward look.
   - `monochrome-clean` — Crisp white/zinc editorial contrast (`#FFFFFF` / `#18181B`), Apple minimal feel.
   - `custom` — User-provided hex colors (`primaryColor`, `secondaryColor`, `textColor`, `surfaceColor`).
3. **Layout Template**
   - `clean-modern` *(default)* — Full-bleed talking-head, pill-highlighted captions, frosted callouts.
   - `pop-kinetic` — Bold thick-outline uppercase bouncy captions, strong punch-in cuts, stat badges.
   - `split-broll` — Split-screen B-roll cutaways while keeping talking-head face visible and voice live.
   - `editorial-frame` — Subtle color grade + vignette, refined lower-third callouts, calm motion.

Always expose **theme preset, layout template, and custom hex color overrides** in the
composition's **Zod schema (`defaultProps`)** so the user can swap themes or tweak
colors live inside Remotion Studio.

---

## Step 2: Bootstrap the Remotion Project

- If no Remotion project exists yet, load `remotion-create` and scaffold the project.
- Install needed packages with `npx remotion add`:
  ```bash
  npx remotion add @remotion/media @remotion/captions @remotion/transitions @remotion/effects @remotion/google-fonts zod
  ```
  *(If using Text Behind Subject, also add `@remotion/video-matting`, `@huggingface/transformers`, `mediabunny`, `@mediabunny/server` per `remotion-markup/video-matting.md`.)*
- Copy source footage into `public/` and reference local files via `staticFile()`.

---

## Step 3: Audio Cleanup & Auto-Cut Silence

### 3A. Studio Voice Cleanup & `-14 LUFS` Normalization *(Recommended for phone/raw mic audio)*
```bash
python "<SKILL_DIR>/scripts/enhance_audio.py" "public/raw.mp4" --preset podcast --target-lufs -14 --out "public/raw-clean.mp4"
```
Presets: `podcast` (rumble cut + light denoise + gentle compressor + vocal presence + `-14 LUFS`), `natural`, or `loudnorm-only`. Copies video stream losslessly (`-c:v copy`).

### 3B. Adaptive Silence Detection (Auto-Cut Dead Air)
```bash
python "<SKILL_DIR>/scripts/detect_cuts.py" "public/raw-clean.mp4" --min-silence 0.45 --pad-before 0.08 --pad-after 0.10 --fps 30 --out "src/data/cuts.json"
```
- Verify `src/data/cuts.json` segments. Adjust with `--threshold-offset -4` (cut less) or `+3` (cut more) if needed.

---

## Step 4: Transcribe, Remove Filler Words & Auto-Highlight

1. Load `remotion-captions` (`transcribe-captions.md` or `import-srt-captions.md`) to generate word-level `Caption[]` JSON aligned to source timestamps.
2. Clean filler words (`umm`, `uhh`, `eee`, `anu`, etc.), auto-tag numbers/currencies/keywords for accent highlights + SFX hits, and optionally export `.srt`:
   ```bash
   python "<SKILL_DIR>/scripts/process_captions.py" "src/data/captions.json" --lang both --keywords "AI,gratis,rahasia" --out "src/data/captions-enriched.json" --export-srt "out/subtitles.srt"
   ```
3. If the user wants **bilingual captions** (e.g., Indonesian + English), follow [Multi-Platform & Bilingual](./references/multiplatform-and-bilingual.md).

---

## Step 5: Prepare Offline Sound Effects (SFX)

- **Offline synthesized SFX** (zero external downloads):
  ```bash
  python "<SKILL_DIR>/scripts/generate_sfx.py" --out-dir "public/sfx"
  ```
  Generates `pop.wav`, `bloop.wav`, `whoosh.wav`, `ding.wav`, and `click.wav`.
- Optionally pair with online Remotion SFX URLs (`remotion-markup/sfx.md`).
- Mix SFX at `volume={0.22}`–`0.35` and duck BGM to `volume={0.08}`–`0.12`.

---

## Step 6: Build the Editable Hybrid Composition

Load `remotion-markup` and `remotion-interactivity` before writing TSX:

1. **Theme & Safe-Zone Setup**: Use `src/theme.ts` ([Themes & Templates](./references/themes-and-templates.md)) and `getSafeZone(width, height)` ([Multi-Platform & Bilingual](./references/multiplatform-and-bilingual.md)).
2. **Timeline Architecture**:
   - Use `<TransitionSeries>` for auto-cut speech clips; keep `<Video>` and shot-synced captions inside the same `<TransitionSeries.Sequence trimBefore={...} durationInFrames={...}>`.
   - Place persistent overlays, hook banner, callout cards, split-screen B-roll, SFX cues, and BGM on sibling `<Sequence>` layers.
   - Keep talking-head voice audio live during B-roll cutaways.
3. **Core & Viral Motion Components**:
   - Core blueprints (`PrismCaptions`, `HookBanner`, `CalloutCard`, `BrollCutaway`, `ProgressBar`): [Components & SFX](./references/components-and-sfx.md).
   - High-retention upgrades (`TextBehindSubjectShot`, `CounterStat`, `ChapterProgressBar`, `CtaEndCard`): [Viral Effects & Components](./references/viral-effects-and-components.md).
4. **Remotion 4 Rules**: Use `<Video>` & `<Audio>` from `@remotion/media`, isolate `useCurrentFrame()` in leaf components, animate via inline `interpolate()` + `Easing.spring()` with CSS `scale`/`translate`/`rotate`.

---

## Step 7: Preview, Validate & Export

1. **Typecheck**: Run `npx tsc --noEmit`.
2. **Open Studio**: Load `remotion-best-practices` / `remotion-studio` and run `npx remotion studio` so the user can live-switch themes, templates, custom hex colors, and multi-platform compositions.
3. **Spot-Check**: Verify audio-caption sync, safe zones for each target aspect ratio, contrast readability, and smooth cut seams.
4. **Render (Only When Requested)**: Export final MP4(s) via `npx remotion render` (`remotion-render` skill) only when the user explicitly asks to render.
