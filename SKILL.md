---
name: prism-cut
description: >-
  Local-first agentic video production on Remotion 4, Three.js, Edge Neural
  TTS and FFmpeg, in three workflows. Workflow A: polish talking-head clips
  (9:16, 4:5, 1:1, 16:9) with -14 LUFS voice cleanup, silence/filler auto-cut,
  dynamic or bilingual captions, Text Behind Subject and offline SFX. Workflow
  B: turn a YouTube URL or podcast into viral 9:16 clips (highlight scoring,
  section-only download, face-track or 2-speaker crop, cover and publish kit).
  Workflow C: turn a plain or tagged script, or your own VO, into a faceless
  motivational/storytelling Short with the Prism Diorama 3D engine, or into a
  mystery, true-crime, history or documentary video with the Prism Casefile
  engine (evidence boards, redacted documents, timelines, archival photos,
  muted YouTube B-roll) as 9:16 Shorts or 16:9 YouTube Long with chapters and
  1280x720 thumbnails. Also brand kits, 3D inserts, plan validation and render
  QA.
---

# Prism Cut — Multi-Theme Video Editor, Viral Clipper & Faceless Studio Skill

End-to-end agentic video production skill supporting **three seamless workflows**:

- **Workflow A — Direct Short-Form Polish**: You already have a raw talking-head clip -> clean audio to `-14 LUFS`, auto-cut silence & fillers, add dynamic/bilingual captions, 2D/3D motion graphics, offline SFX, preview & export.
- **Workflow B — Long-Form / Podcast Viral Clipper** *(OpusClip-style, local-first, zero Redis/API keys)*: Paste a YouTube/podcast URL or long 16:9 file -> fetch subtitles fast -> AI Viral Highlight Scoring (`0–100`) -> download ONLY the winning highlight section -> smart `16:9 -> 9:16` face-tracking or 2-speaker split -> polish with Workflow A -> render `PrismCover` thumbnail + `publish-kit.md`.
- **Workflow C — Faceless Script-to-Video (Motivational / Storytelling / Explainer)**: Paste a plain or emotionally tagged script (`[intrigue]`, `[relate]`, `[twist]`, `[punchline]`) — or bring your own recorded VO (`--vo-file`) — -> generate natural neural voiceover (`-14 LUFS`) + word-level storyboard + ambient pad BGM via `scripts/generate_tts.py` -> scaffold the **reusable, original `Prism Diorama` 3D engine (`scripts/scaffold_diorama.py`)** and write ONLY a compact ~45-line declarative scene plan (**zero AI images, ~90% fewer tokens, volumetric god-ray lighting & sculpted miniature stages**) -> render polished MP4, cover still, `.srt`, and `publish-kit.md`.

> Always pair this skill with the installed Remotion skills (`remotion-best-practices`,
> `remotion-create`, `remotion-captions`, `remotion-markup`, `remotion-interactivity`,
> `remotion-studio`, `remotion-render`) instead of duplicating Remotion fundamentals.

---

## Workflow C: Faceless Script-to-Video *(Run if input is a text/tagged script with no raw footage)*

**Fast path: `scripts/prism.py` orchestrator (preferred for Diorama & Casefile)**: one resumable command chain replaces steps 1–4 below and keeps every output in the `prism-clips/<slug>/` convention.
```bash
python "<SKILL_DIR>/scripts/prism.py" doctor        # first run on a machine: what is missing + the fix for this OS (doctor --install: yt-dlp, OpenCV<5, edge-tts, whisper model)
python "<SKILL_DIR>/scripts/prism.py" new <slug> --engine casefile|diorama --script script.txt [--vo my-vo.wav] --title "<story title>" [--aspect 16:9] [--bgm-mood tense-pulse]
python "<SKILL_DIR>/scripts/prism.py" run <slug>    # setup -> audio -> plan: writes a TIMED DRAFT src/data/plan.json + cover.json, prints 1 line per scene, exits 3
#   Author ONLY the scene visuals in src/data/plan.json (keep startFrame/durationInFrames) and src/data/cover.json. Captions stay in src/data/captions.json: never read or paste them.
python "<SKILL_DIR>/scripts/prism.py" run <slug>    # validate (validate_plan.py + strict tsc) -> render -> qa (verify_render.py) -> deliver (ready-to-upload/)
python "<SKILL_DIR>/scripts/prism.py" status <slug> # stage table; `run <slug> --from render` forces a rerun from a stage
python "<SKILL_DIR>/scripts/prism.py" history        # delivered episodes from prism-clips/_ledger.json (looks used, sections clipped)
```
- Stages rerun only when their inputs change (edit the cover -> only render + deliver rerun). An untouched draft is refused unless `--accept-draft`. Every delivery is logged in `prism-clips/_ledger.json`; the draft picks the `visualStyle` / `coverStyle` / first and cover diorama stage used longest ago by that engine (it survives deleted project folders), and clips from an already-clipped URL exclude those sections from the shortlist, but you still author story-specific scenes.
- Exit codes: `0` done, `3` plan needed, `1` failed (the failing stage and command are printed; `prism.json` records them).
- `deliver` writes `<slug>.mp4`, `cover.png` (+ `thumbnail.png` for 16:9), `subtitles.srt`, `chapters.txt` (only scenes with `chapterTitle` or a `chapter-title` scene) and a factual `publish-kit.md` whose Titles / Description / Pinned comment / Hashtags sections you fill in.

Follow [Faceless Script-to-Video Guide](./references/faceless-script-to-video.md) in full:

1. **Generate Neural Voiceover (or Bring Your Own VO), Storyboard & Auto-Ducked Multi-Mood BGM** *(free `edge-tts`, zero API keys)*:
   ```bash
   python "<SKILL_DIR>/scripts/generate_tts.py" "script.txt" --voice id-ID-ArdiNeural --rate -6 --fps 30 --generate-ambient-bgm --bgm-mood warm-piano --duck-bgm --out-dir "public/audio"
   # Or bring your own pre-recorded voiceover (4 moods: warm-piano | tense-pulse | hopeful-dawn | documentary-minimal):
   python "<SKILL_DIR>/scripts/generate_tts.py" "script.txt" --vo-file "my-vo.wav" --fps 30 --generate-ambient-bgm --bgm-mood tense-pulse --duck-bgm --out-dir "public/audio"
   ```
   - Automatically strips `[tag]` markers from speech & captions (never display `[intrigue]`/`[twist]` on screen!) while using them for dramatic pause timing & scene choreography.
   - `--duck-bgm` gates the BGM off `narration.wav`: a steady dip while each sentence is spoken (short gaps between words stay ducked, so no pumping), back up in real pauses. *(For Workflow A/B clips, duck against the edited timeline: `scripts/mix_bgm.py --voice public/raw-clean.mp4 --timeline src/data/timeline-synced.json --mood documentary-minimal --out public/audio/bgm-bed.wav`; `prism.py --engine clip --bgm-mood <mood>` or `--bgm track.mp3` does this for you.)*
2. **Prepare Visuals (Default: Zero-Image `prism-diorama` 3D Engine — Ultra Token-Efficient & Anti-Repetitive!)**:
   - **Visual Modes (Zero AI Images, ~90% Token Savings)**:
     - **`prism-diorama` *(3D Storytelling Default)***: Run `python "<SKILL_DIR>/scripts/scaffold_diorama.py" "remotion-project/src"` (see [Prism Diorama 3D Guide](./references/prism-diorama-3d.md)) — **10 architectural miniature stages**, **7 lighting presets**, **8 camera rigs**, `autoSplitLongBeats`, optional `cinematicDof` bokeh, and declarative character variety (`outfit`, `hairStyle`, `accessory`).
     - **`prism-casefile` *(2.5D & Cinematic Documentary Engine — v2.5 Native `9:16` Shorts & `16:9` YouTube Long!)***: Run `python "<SKILL_DIR>/scripts/scaffold_casefile.py" "remotion-project/src"` (see [Prism Casefile 2.5 Guide](./references/casefile-mystery.md)) — **auto-responsive `9:16` & `16:9`**, **4 era/mood visual styles** (`noir-crime`, `keraton-manuscript`, `cold-archive`, `sepia-folklore` with adaptive dynamic captions), **11 reusable documentary scenes** (`chapter-title`, `video-broll` for weaving muted YouTube B-roll links via `scripts/fetch_broll.py`, `fullbleed-cinema`, `photo-collage`, `split-compare`, `quote-manuscript`, `photo-dossier`, `evidence-board`, `redacted-doc`, `radar-map`, `timeline-log`), **3 distinct Cover & `1280×720` YouTube Thumbnail layouts** (`evidence-board`, `fullbleed-poster`, `archive-frontpage`), flat local-image ingest, auto YouTube `00:00` chapters & lossless chunked concat (`scripts/export_chapters.py`), `--bgm-mood tense-pulse --duck-bgm`, and offline investigation SFX. **Always rotate `visualStyle`, `coverStyle`, and scene rhythm across consecutive episodes!**
     - **Token Discipline**: NEVER rewrite the diorama or casefile engine per video! Only write a compact declarative scene plan (`dioramaPlan.ts` or `casefilePlan.ts`, ~45 lines).
     - **Anti-Clone Episode Visual Diversity Rule (CRITICAL!)**: NEVER copy-paste the previous episode's stage sequence, cover stage, or character outfit! Before authoring a new plan, check the latest episode in `prism-clips/*/` and intentionally pick **story-specific stages/scenes, a different cover composition + lighting preset, and fresh character styling** so every Short feels visually distinct.
     - **Validate the Plan Before Rendering (0 tokens)**: Author the plan as JSON (`src/data/plan.json`, imported and typed with `as CasefileVideoPlan` / `as DioramaVideoPlan`) and run `python "<SKILL_DIR>/scripts/validate_plan.py" "src/data/plan.json" --public-dir "public"` (add `--captions src/data/vo-captions.json` when captions live in a separate file). It reports exact JSON paths for typos, invalid `kind`/`stage`/`camera` enums, broken evidence links, scene gaps/overlaps, uncovered narration tail, out-of-order captions and missing `public/` assets, and exits 1 on failure. Fix every error before `npx remotion render`.
     - **Composition Wrapper**: Register engines through a tiny wrapper (`const Story: React.FC = () => <PrismCasefileStory {...plan} />;` then `<Composition component={Story} ... />`); passing the engine directly as `component` fails Remotion 4 typing (`Record<string, unknown>` props).
     - Alternative modes when explicitly requested: `threejs-atmospheric` (abstract geometric 3D), `cinematic-stills` (Ken Burns photos), or `kinetic-editorial`.
3. **Compose in Remotion 4**: Pass your declarative plan to `<PrismDioramaStory />` and `<PrismDioramaCover />` — includes multi-shot damped camera rigs, cross-fades, clean editorial captions synced to `storyboard.json`, soft ambient BGM (`volume={0.14}`–`0.18`), and minimal tasteful SFX only on key turns (`[twist]`/`[punchline]`).
4. **Export & Organize**: Render MP4 + clean `PrismCover` thumbnail + `.srt` + `publish-kit.md` into `prism-clips/<content-slug>/ready-to-upload/` following the Human-Craft Editorial Guardrails below.

---

## Workflow B: Long-Form / Podcast Viral Clipper *(Run first if input is a URL or long 16:9 video)*

**Fast path: `scripts/prism.py --engine clip` (preferred)**: runs every deterministic step of Workflows B and A and stops only where judgment is needed.
```bash
python "<SKILL_DIR>/scripts/prism.py" new <slug> --engine clip --url "<URL>" --language id [--section 00:14:22-00:15:14] [--keywords "AI,gratis"] [--aspect 9:16]
python "<SKILL_DIR>/scripts/prism.py" new <slug> --engine clip --source raw-talk.mp4 --language id      # Workflow A: your own footage
python "<SKILL_DIR>/scripts/prism.py" run <slug>
python "<SKILL_DIR>/scripts/prism.py" batch <slug> --url "<URL>" --count 3 [--brand <brand>] [--bgm-mood documentary-minimal]   # N clips from one episode
```
- `batch` (preferred for "cut N clips from this podcast"; also `--source <long recording>`): transcribes the episode once, prints a shortlist of `max(8, 2N)` windows minus every section already clipped from this source (ledger), and exits 3. Write `<root>/<slug>/highlights.json` with up to N non-overlapping ranked picks (`startTime`, `endTime`, `suggestedHookTitle`, `viralReason`) and run `batch <slug>` again: each pick becomes project `<slug>-01..N` (section-only download, or an exact cut of the recording) and runs the stages below, stopping at each clip's `plan` (use `--accept-draft` to render every draft). Rerunning resumes; the closing table shows each clip's status, and `<root>/<slug>/index.html` lays every clip out side by side (player with the cover as poster, hook, why it was picked, section, score, length, loudness, QA, and links to the MP4, cover, subtitles and publish kit) so the user can pick what to post. Give the user that path.
- `source` (URL only): subtitles, or audio + `transcribe.py` when none exist, then `score_highlights.py` prints the shortlist and exits 3. Write `src/data/highlights.json` (rank 1 = the clip) and run again; it downloads only that section. Any source whose aspect differs from `--aspect` goes through `smart_crop.py` (`--crop-mode`). YouTube's bot check / HTTP 429 / stalled downloads are retried with backoff; if they persist, ask the user before exporting `PRISM_YTDLP_COOKIES_FROM_BROWSER=chrome` (or `PRISM_YTDLP_COOKIES=cookies.txt`), which uses their signed-in session, then rerun (batches resume).
- `clean` (`enhance_audio.py` -14 LUFS + `detect_cuts.py`) and `captions` (`transcribe.py` on `raw-clean.mp4` -> `process_captions.py` -> `sync_timeline.py`, honoring `--keywords` / `--anchor`) need no tokens. Transcription uses whisper.cpp when `whisper-cli` is installed and a ggml model sits in `prism-clips/_models` (`python scripts/fetch_whisper_model.py` fetches large-v3-turbo-q5_0, 547 MB; or set `$WHISPER_CPP_MODEL`), else openai-whisper `--whisper-model` (default small, weak on Indonesian; the log prints a tip). Turbo is far more accurate and, on a GPU build (Metal/CUDA/Vulkan), faster than small on CPU; it can skip a quick phrase and stretch the next word over it, so subtitle words with no heard counterpart are put back when a word beside them overruns how long it takes to say (`Karena? Nyari stroke. Ya` restored before `karena dia`); the log lists them. Turbo ignores the prompt (prompted, it drops whole sentences); the respelling below still applies. For URL clips Whisper is prompted with the names the episode subtitles and title spell (words they nearly always capitalize near the clip), so speakers and brands come out spelled like the source; add `--keywords` for names they miss. The prompt only biases Whisper, so afterwards caption words that sound like one of those names are respelled (`we're genius` -> `Weird Genius`, `Zintia` -> `Cynthia`; one-word names need an exact sound match, so common words stay) and the log lists every fix. Short runs Whisper misheard are respelled the way the episode subtitles have them at the same moment (`setrub` -> `stroke`, `asa murah` -> `asam urat`): only when both sound alike, never formalizing slang Whisper heard (`gak`, `gue`), never a word Whisper was sure of; timing stays Whisper's. A lone `%` joins its number (`64 %` -> `64%`).
- `plan` drafts `src/data/plan.json` + `cover.json` for the **Prism Clip engine** (`templates/prism-clip/`, `scaffold_clip.py`) and exits 3: theme/layout from `--brand` (`<root>/_brands/<slug>.json`) or rotated by the ledger, `@handle`, CTA, `Source: <uploader>` for URL clips, the BGM bed, and a cover frame from the clip's subject: the longest kept stretch of the camera angle on screen most of the clip (the guest a podcast keeps cutting back to, not the host's opening question), or the opening seconds of a single-angle video. Delete `public/cover-frame.jpg` and run again to re-pick it. It prints the emphasis words, anchored cues and up to 3 `teaser line`s: 1-5 s phrases from later in the clip. When the clip opens with a slow lead-in (greeting, filler, a setup question), add one as `"teaser": {"startMs": ..., "endMs": ...}`: that line plays first as a cold open, a white flash cuts to the real opening and the hook banner follows. The plan stage re-syncs the timeline, captions and BGM bed for it; remove the field to drop it. Skip it when the opening already lands. The draft cover gets `quote` (the strongest teaser line, verbatim, up to 10 words, only when it carries an emphasis word or ends in ?/!), drawn as a speech card above the headline; set your own (up to 12 words the speaker actually says) or remove it. Read the transcript (`src/data/timeline-synced.json` captions) for words it got wrong, above all without episode subtitles to respell from, and add `"captionFixes": {"arwah": "taroan", "omet": "OMAD"}` (1–4 heard words, spelled as the captions have them -> the right spelling): the plan stage applies them to the captions, keeping each run's timing, re-syncs the timeline and SRT, and stops on a key it cannot find. Author `hookTitle` (what the speaker promises), 0–3 `callouts` (`cueId` from `--anchor`, or `startFrame`/`durationInFrames`; 2–6 word headlines the speaker actually says) and the cover headline, then run again (or `--accept-draft`). Plan fields: `themePreset` (7 presets), `layoutTemplate` (`clean-modern` / `pop-kinetic` / `editorial-frame`), `hookTitle`, `callouts`, `channelHandle`, `sourceCreditText`, `ctaText`, `punchZoomIntensity`, `wordsPerPage`, `showProgressBar`, `bgmFile`, `enableSfx`; see `templates/prism-clip/types.ts`.
- `validate` runs `validate_plan.py --engine clip --timeline src/data/timeline-synced.json` (cue ids, frames inside the edit, enums, assets) + strict `tsc`; then render, `verify_render.py` QA (size, fps, exact length, cover) and `ready-to-upload/` (mp4, cover, edited SRT, publish kit with the source credit) follow automatically.
- Need something the engine lacks (B-roll cutaways, 3D visuals, a hook cold-open)? Replace `src/Root.tsx` with your own composition per Step 6 (keep `Story`/`Cover` ids; `src/prism3d/` is already scaffolded). A hand-written Root is never overwritten and skips the clip plan schema.

Manual steps (what the clip engine runs), per the [Long-Form Clipper Guide](./references/longform-clipper.md):

1. **Stage 1 — Fast Metadata & Subtitles Fetch** *(saves bandwidth — skips downloading full 4K video)*:
   ```bash
   python "<SKILL_DIR>/scripts/fetch_media.py" "<URL>" --subs-only --sub-langs "id,en" --out-dir "public/source" --filename "episode"
   ```
   *(If no subtitles exist, use `--audio-only` and transcribe locally: `python "<SKILL_DIR>/scripts/transcribe.py" "public/source/episode.m4a" --language id --out "public/source/episode.captions.json"`.)*
2. **Stage 2 — AI Viral Highlight Scoring (`0–100`)**:
   First shortlist with the zero-token pre-filter (never read a full long transcript into context):
   ```bash
   python "<SKILL_DIR>/scripts/score_highlights.py" "public/source/episode.id.srt" --top 8 --out "src/data/highlight-candidates.json"
   ```
   It merges rolling YouTube auto-sub lines, cuts sentence-aligned 30–65s windows and prints a ranked table plus each window's text (typically under 10% of the transcript). Then score ONLY those candidates with the 4-factor rubric (Hook Strength, Retention, Standalone Value, Shareability) and write top 3–5 ranked clips to `src/data/highlights.json`. Present candidates to the user (or auto-select Rank #1 if asked for full autopilot).
3. **Stage 3 — Section-Only HD Download**:
   ```bash
   python "<SKILL_DIR>/scripts/fetch_media.py" "<URL>" --section "00:14:22-00:15:14" --out-dir "public" --filename "raw"
   ```
4. **Stage 4 — Smart `16:9 -> 9:16` Reframing (Face Tracking or 2-Speaker Podcast Split)**:
   ```bash
   python "<SKILL_DIR>/scripts/smart_crop.py" "public/raw.mp4" --mode auto --out-track "src/data/cropTrack.json" --out-video "public/raw-vertical.mp4"
   ```
   - With `opencv-python` (`<5`), `auto` decides per camera shot: a wide two-shot (two animated faces seen through most of the shot, at least a quarter of the frame apart; a third false face no longer hides it) becomes a top/bottom split framed on those two faces, and every other shot follows the active speaker frame by frame (`cropTrack.json` keyframes). `selectedMode` reports `podcast-split` (all shots split), `shot-aware` (mixed) or `face-track` (none). `--mode face-track` never splits; without OpenCV it falls back to a center crop.
5. **Continue into Workflow A (Step 1–7)** using `public/raw-vertical.mp4` (or `public/raw.mp4` + `cropTrack.json`), then generate the cover still (`npx remotion still PrismCover out/cover.png`) and `out/publish-kit.md`!

---

## Workflow A: Direct Short-Form Hybrid Editing

*Fast path: `prism.py new <slug> --engine clip --source <video>` automates Steps 2–7 with the Prism Clip engine (see Workflow B): you only author the hook, callouts and cover in `src/data/plan.json` / `cover.json`. Build Step 6 by hand only for what the engine lacks.*

### Step 1: Intake, Brand Kit, Format, Theme & Template Selection

Confirm (or state smart defaults):
1. **Brand Kit / Creator Identity (100% White-Label + Multi-Brand Anti-Clone)** — see [Brand Kit Guide](./references/brand-kit.md):
   - Check `prism-clips/_brands/` (`python "<SKILL_DIR>/scripts/init_brand.py" --list`) for an existing channel/client brand profile, or create one once via `scripts/init_brand.py --archetype <podcast-hype|news-authority|cinematic-story|tech-modern|minimal-editorial|mystery-dossier>`.
   - **Multi-Brand Anti-Clone Rule**: When running multiple channels (e.g., 1 podcast channel + 1 politics/news channel), assign distinct `archetype` / `visualDna` values (`fontDisplay`, `captionStyle`, `motionFeel`, `sfxProfile`, `coverLayout`, `lowerThirdStyle`) so each channel looks like its own independent media brand—not a color-swapped clone.
   - Applies the user's own `channelName`, `@handle`, optional logo watermark, default theme/custom hex colors, CTA copy, default hashtags, and (for Workflow B podcast clips) automatic `SourceCreditBadge` from `episode.meta.json`.
   - Never add a forced "Made with Prism Cut" watermark.
2. **Source Media & Formats**: Default `1080x1920` (`9:16` @ 30fps); supports multi-platform repurposing (`4:5` `1080x1350`, `1:1` `1080x1080`, `16:9` `1920x1080`). See [Multi-Platform & Bilingual](./references/multiplatform-and-bilingual.md).
3. **Color Theme Preset (or Custom Hex)** — see [Themes & Templates](./references/themes-and-templates.md):
   - `citrus-pulse` (`#FF6B00` / `#FFB300`) · `emerald-bounce` (`#10B981` / `#A3E635`) · `cobalt-spark` (`#2563EB` / `#38BDF8`) · `crimson-noir` (`#E11D48` / `#FB7185`) · `noir-dossier` (`#DC2626` / `#F59E0B`) · `violet-neon` (`#7C3AED` / `#EC4899`) · `monochrome-clean` (`#FFFFFF` / `#18181B`) · `custom` (any hex).
4. **Layout Template**:
   - `clean-modern` *(default)* · `pop-kinetic` · `split-broll` · `editorial-frame` · `case-dossier` *(2.5D investigation/mystery)*.

Always expose theme preset, layout template, custom hex overrides, and Brand Kit
controls (`channelHandle`, `watermarkMode`, `showSourceCredit`) in the
composition's **Zod schema (`defaultProps`)** for live editing in Remotion Studio.

### Step 2: Link the Shared Single-Install Remotion Runtime *(NEVER `npm install` Per Video!)*

- **Zero-Reinstall Rule**: Never run `npm install` or `remotion-create` from scratch for every new video project! Instead, use one permanent shared runtime at `~/prism-clips/_runtime` (`scripts/setup_runtime.py`):
  ```bash
  # Check if shared runtime is already ready (Remotion 4 + Three.js + Chromium):
  python "<SKILL_DIR>/scripts/setup_runtime.py" --status

  # Instant zero-copy link (<0.1s, 0 MB extra disk, 0 npm install! Auto-installs ONCE if missing):
  python "<SKILL_DIR>/scripts/setup_runtime.py" --link "prism-clips/<content-slug>/remotion-project"
  ```
- Only install extra optional packages (e.g. `@remotion/video-matting` for Text Behind Subject) ONCE inside `~/prism-clips/_runtime` so every future project inherits them automatically.

### Step 3: Studio Audio Cleanup & Auto-Cut Silence

- **Voice Cleanup & `-14 LUFS` Normalization** *(lossless video copy)*:
  ```bash
  python "<SKILL_DIR>/scripts/enhance_audio.py" "public/raw.mp4" --preset podcast --target-lufs -14 --out "public/raw-clean.mp4"
  ```
- **Adaptive Silence Detection**:
  ```bash
  python "<SKILL_DIR>/scripts/detect_cuts.py" "public/raw-clean.mp4" --min-silence 0.45 --pad-before 0.08 --pad-after 0.10 --fps 30 --out "src/data/cuts.json"
  ```

### Step 4: Transcribe Final Clip, Sync Cuts & Word-Anchor 3D/Visual Cues *(Zero-Drift Sync Law!)*

1. **NEVER reuse Stage-1 YouTube `.srt` timings for final captions or 3D cues** (yt-dlp `--download-sections` can shift start keyframes by 0.5–2.5s!). Always transcribe the **final normalized 30fps CFR `public/raw-clean.mp4`** with word-level timestamps: `python "<SKILL_DIR>/scripts/transcribe.py" "public/raw-clean.mp4" --language id --out "src/data/captions.json"` (local whisper.cpp via `WHISPER_CPP_MODEL`, else the openai-whisper CLI; `--prompt` spells names and jargon correctly).
2. Clean ID/EN filler words and auto-highlight numbers/currencies/keywords:
   ```bash
   python "<SKILL_DIR>/scripts/process_captions.py" "src/data/captions.json" --lang both --keywords "AI,gratis" --out "src/data/captions-enriched.json"
   ```
3. **Optional TTS Hook Cold-Open (Off by Default — Enable Only When Requested!)**:
   - If the user asks for a viral 2–3s narrator TTS hook intro before a slow-opening podcast clip (or skip completely for direct live-speaker openings!), run:
     ```bash
     python "<SKILL_DIR>/scripts/generate_hook_tts.py" --text "Ternyata lebih dari 80% orang Indonesia kurang vitamin ini!" --voice id-ID-ArdiNeural --rate 6 --fps 30 --out-dir "public/audio" --out-json "src/data/hook-tts.json"
     ```
   - Then pass `--intro-json "src/data/hook-tts.json"` into `sync_timeline.py` below so all main podcast captions, `.srt`, and 3D cues automatically shift by `introFrames` (`0ms` drift!), and drop `<HookColdOpen />` (copied via `scaffold_3d_pack.py`) inside `<Sequence from={0} durationInFrames={introFrames}>` with the main clip starting at `<Sequence from={introFrames}>`.
4. **Mandatory Timeline Sync & Word-Anchored 3D/Visual Cues (`scripts/sync_timeline.py`)**:
   Remaps every word timestamp through `cuts.json` + `<TransitionSeries>` overlap frames (plus optional `--intro-json` cold-open offset) AND locks every `Hybrid3DStage` dock window, 3D visual, `CalloutCard`, and `.srt` cue to the **exact frame the keyword is spoken** (zero manual frame guessing, ±0ms drift!):
   ```bash
   python "<SKILL_DIR>/scripts/sync_timeline.py" "src/data/captions-enriched.json" \
     --cuts "src/data/cuts.json" --video "public/raw-clean.mp4" --fps 30 --transition-frames 0 \
     --anchor "chart_main:turun 15:4.5" --anchor "card_tip:3 langkah:3.5" \
     --out "src/data/timeline-synced.json" --export-srt "out/subtitles.srt"
   # Add --intro-json "src/data/hook-tts.json" ONLY if using the optional TTS Hook Cold-Open!
   ```
5. For **bilingual captions**, follow [Multi-Platform & Bilingual](./references/multiplatform-and-bilingual.md).

### Step 5: Prepare Offline Sound Effects (SFX)

```bash
python "<SKILL_DIR>/scripts/generate_sfx.py" --out-dir "public/sfx"
```
Generates `pop.wav`, `bloop.wav`, `whoosh.wav`, `ding.wav`, `click.wav`, plus 3 investigative SFX (`boom.wav`, `shutter.wav`, `typewriter.wav`). Keep SFX at `volume={0.18}`–`0.35`. BGM is a pre-rendered bed: `generate_tts.py --duck-bgm` or `mix_bgm.py` writes it leveled (`-20 LUFS` in pauses, `-8 dB` under speech, tune with `--bgm-lufs` / `--level-lufs` and `--duck-db`) at the exact composition length. Play it **once from frame 0 at `volume={1}`** (engines: `bgmVolume`, default 1). Never `<Audio loop>` a BGM file and never add your own fades: loop seams and the pad's built-in fades leave silent gaps; pass your own track as `mix_bgm.py --bgm track.mp3`, which trims its silence and crossfades the repeats.

### Step 6: Build the Editable Hybrid Composition

Load `remotion-markup` and `remotion-interactivity`:
- Use `src/theme.ts` ([Themes & Templates](./references/themes-and-templates.md)) and `getSafeZone()` ([Multi-Platform & Bilingual](./references/multiplatform-and-bilingual.md)).
- Keep `<OffthreadVideo>` (preferred for zero-drift frame-accurate seeking across jump cuts) inside `<TransitionSeries.Sequence trimBefore={seg.trimBeforeFrames} durationInFrames={seg.durationInFrames}>`, and drive `<PrismCaptions>`, `Hybrid3DStage`, `BarChart3D`, and `CalloutCard` **strictly from `timeline-synced.json`** (`captions`, `dockWindows`, `visualCues`)!
- Core overlays (`PrismCaptions`, `HookBanner`, `CalloutCard`, `BrollCutaway`, `ProgressBar`): [Components & SFX](./references/components-and-sfx.md).
- Brand overlays (`BrandWatermark`, `SourceCreditBadge`, `BrandedCtaEndCard`): [Brand Kit Guide](./references/brand-kit.md).
- Viral components (`TextBehindSubjectShot`, `CounterStat`, `ChapterProgressBar`, `CtaEndCard`): [Viral Effects & Components](./references/viral-effects-and-components.md).
- Optional 3D Motion Pack (`3d-lite` CSS 3D tilted glass cards & **`3d-webgl` 10-Variant Reusable Three.js Library** installed via `python "<SKILL_DIR>/scripts/scaffold_3d_pack.py" "remotion-project/src"` — choose topic-matched `kind`: `bar-chart`, `donut-gauge`, `globe-pins`, `comparison-scale`, `timeline-path`, `anatomy-capsule`, `money-stack`, `social-feed`, `brain-nodes`, `phone-mockup`; **never repeat the same 3D visual across consecutive podcast clips**, and **always wrap talking-head video in `Hybrid3DStage`!**): [3D Motion Pack](./references/threejs-3d-pack.md).
- **Human-Craft Editorial Guardrails (No "AI-Slop" Clutter)**:
  - **Progress Bar Default**: Use a sleek 6–8px accent line with **NO text labels**. Only use `ChapterProgressBar` with text when explicitly requested for multi-step tutorials—and use viewer-facing topic words (never script jargon).
  - **Ban Internal/Tech Meta-Labels on Real Videos & Covers**: Never print words like `HOOK`, `CERITA`, `3D DATA`, `3D DATA BREAKDOWN`, `3D MOTION EDITION`, `THREE.JS`, `MOTION PACK`, `B-ROLL CUTAWAY`, `SPEAKER CAM`, `AI EDITED`, `CTA`, `INTRO`, `OUTRO`, or `BRANDING` on real user videos **or `PrismCover` thumbnails**. Every visible badge/footer must describe the *story or show* (e.g., `HASIL LAB`, `POLA DIET`, `#NGOPENK`) or be omitted entirely.
  - **One Brand Mark at a Time**: Show `@handle` / logo once in a subtle corner (plus optional closing CTA); never repeat the brand name in multiple bars simultaneously.
  - **Visual Restraint**: Never cover a speaker's face, and keep at most 1–2 overlay elements on screen alongside captions so the edit feels crafted by a human editor.
- Optional Cover Still (`PrismCover`): [Long-Form Clipper Guide](./references/longform-clipper.md).

### Step 7: Preview, Validate, Organize & Export

1. Run `npx tsc --noEmit` and, for Diorama/Casefile plans, `python "<SKILL_DIR>/scripts/validate_plan.py" src/data/plan.json --public-dir public`.
2. Open `npx remotion studio` (`remotion-studio`) so the user can live-switch themes, templates, custom hex colors, and preview cuts.
3. Only run `npx remotion render` (`remotion-render`) or `npx remotion still PrismCover out/cover.png` when the user explicitly requests export.
4. **Zero-Token Post-Render QA & 3×2 Contact Sheet (`scripts/verify_render.py`)**:
   - After rendering any MP4 (Workflow A, B, or C), run:
     ```bash
     python "<SKILL_DIR>/scripts/verify_render.py" "out/video.mp4" --contact-sheet "out/qa-contact-sheet.png" \
       --expect-size 1080x1920 --expect-fps 30 --expect-duration 58.2 --still out/cover.png:1080x1920
     ```
   - Automatically verifies black frames, frozen frames (with timestamps), dead air ≥2.5s (FAIL when over half the audio is silent), A/V duration parity, `-14 LUFS` loudness/true-peak, the expected size/fps/length, and that every `--still` exists, has its size and is not one flat colour, plus with `--expect-faces` (OpenCV) a warning for every 3s+ span with no face in frame, where a speaker crop drifted onto a mic, a screen or a wall, at **0 LLM tokens** (`prism.py` passes all of these; `--expect-faces` for clips cropped to a speaker), and tiles 6 evenly-spaced frames into ONE **3×2 contact sheet PNG** (6× fewer vision tokens than inspecting 6 separate PNGs!). Inspect `qa-contact-sheet.png` once, then delete it before handing over `ready-to-upload/`.
5. **Multi-Content Folder Convention (Drive/Publish Ready)**: Organize every video project cleanly under `prism-clips/<content-slug>/` (e.g. `prism-clips/tirta-x-aloy/`) sharing ONE single `prism-clips/_runtime/` (0 MB duplicate `node_modules`!) so multiple contents never mix and `ready-to-upload/` can be uploaded straight to Google Drive:
   ```text
   prism-clips/
   ├── _runtime/                   # Shared single-install Remotion + Three.js node_modules (linked via setup_runtime.py)
   ├── _brands/                    # Reusable white-label Brand Kits (init_brand.py)
   └── <content-slug>/
       ├── ready-to-upload/        # Clean deliverables only (ready for Drive/social upload)
       │   ├── <clip-id>/          # Paired .mp4 + cover .png + .srt per clip
       │   ├── publish-kit.md      # Hook titles, captions, pinned comments & hashtags
       │   └── highlights.json     # Ranked viral highlight metadata
       ├── raw-archive/            # Raw downloaded clips & full episode transcripts
       └── remotion-project/       # Lightweight source (~50 KB, node_modules linked to ../_runtime)
   ```
6. **Maintaining this skill**: after editing anything in `templates/` or `scripts/`, run `bash "<SKILL_DIR>/dev/check.sh"` (CLI smoke, validator fixtures, scaffold, strict `tsc` over every template) and `bash "<SKILL_DIR>/dev/check.sh" --render` to render one still per engine, aspect ratio and cover style into `dev/out/`. `--e2e` additionally drives `prism.py` end-to-end for both engines. CI (`.github/workflows/check.yml`) runs `--render --e2e` on every push to `main` and every PR (`REMOTION_GL=swangle` for GPU-less runners). `setup_runtime.py --init`/`--link` also pins `zod` to the exact version the installed Remotion requires.
