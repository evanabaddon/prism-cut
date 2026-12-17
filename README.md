# Prism Cut

> **English** | [Bahasa Indonesia](README.id.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Remotion 4](https://img.shields.io/badge/Remotion-4.x-0B84F3.svg)](https://remotion.dev)
[![Three.js 3D](https://img.shields.io/badge/Three.js-3D%20Motion%20Pack-111827.svg)](references/threejs-3d-pack.md)
[![FFmpeg](https://img.shields.io/badge/FFmpeg-Auto--Cut%20%26%20--14%20LUFS-007808.svg)](https://ffmpeg.org)
[![Multi-Agent Skill](https://img.shields.io/badge/Agents-Antigravity%20%7C%20Claude%20Code%20%7C%20Cursor%20%7C%20Codex-7C3AED.svg)](#installation)

**Multi-theme hybrid video editor, local-first viral podcast clipper, and faceless script-to-video studio** for AI coding agents built on **Remotion 4**, **Three.js**, **Edge Neural TTS**, and **FFmpeg**.

Three end-to-end workflows in one lightweight skill:
1. **Direct Short-Form Editor**: Turn raw talking-head footage into polished **9:16, 4:5, 1:1, or 16:9** edits with **`-14 LUFS` voice cleanup**, **adaptive silence & filler-word cutting**, **dynamic/bilingual captions**, **Text Behind Subject**, **3D `Hybrid3DStage` inserts**, **split-screen B-roll**, and **offline SFX**.
2. **Long-Form / Podcast Viral Clipper** *(OpusClip-style, zero Redis/servers/extra API keys)*: Paste a **YouTube/podcast URL** or 16:9 long video -> fast subtitle fetch -> **AI Viral Highlight Scoring (`0–100`)** -> section-only HD download -> **smart `16:9 → 9:16` face-track crop or 2-speaker podcast split** -> Remotion 4 polish -> **auto cover thumbnail + publish kit**.
3. **Faceless Script-to-Video Studio *(Original `Prism Diorama 3.1` 3D Engine — 10 Stages, 8 Camera Rigs, Auto-Split, Optional `cinematicDof` Bokeh, 0 AI Images, ~90% Token Savings!)***: Paste a plain or emotionally tagged script (`[intrigue]`, `[relate]`, `[twist]`, `[punchline]`) — or bring your own recorded voiceover (`--vo-file`) — -> **free neural voiceover (`edge-tts`, `-14 LUFS`) + word-level storyboard + 4-mood procedural BGM with speech-gated auto-ducking (`generate_tts.py`)** -> **reusable `Prism Diorama 3.1` 3D engine (`scaffold_diorama.py`)** with 10 architectural miniature stages, procedural hand-painted textures (`DioramaTextures.ts`), real **`PCFSoftShadowMap` shadows + `ACESFilmicToneMapping` + 3D drifting clouds**, **8 cinema camera rigs**, **`autoSplitLongBeats` (>8s)**, optional zero-dependency **`cinematicDof`** optical bokeh, and original painterly editorial cutout characters driven by a tiny ~45-line declarative scene plan -> **0-token automated QA + 3×2 contact sheet (`verify_render.py`)**!

---

## Live Showcase

All six built-in color themes and all four layout templates below were rendered directly with **Remotion 4** using `prism-cut`'s theme tokens, layout templates, and offline synthesized SFX (`scripts/generate_sfx.py`).

| `citrus-pulse` + `clean-modern` | `emerald-bounce` + `pop-kinetic` | `cobalt-spark` + `split-broll` |
| :---: | :---: | :---: |
| ![Citrus Clean Preview](assets/previews/citrus-clean.gif) | ![Emerald Kinetic Preview](assets/previews/emerald-kinetic.gif) | ![Cobalt B-Roll Preview](assets/previews/cobalt-broll.gif) |
| [Watch MP4 w/ SFX](assets/samples/citrus-clean.mp4) | [Watch MP4 w/ SFX](assets/samples/emerald-kinetic.mp4) | [Watch MP4 w/ SFX](assets/samples/cobalt-broll.mp4) |

| `crimson-noir` + `editorial-frame` | `violet-neon` + `pop-kinetic` | `monochrome-clean` + `clean-modern` |
| :---: | :---: | :---: |
| ![Crimson Editorial Preview](assets/previews/crimson-editorial.gif) | ![Violet Kinetic Preview](assets/previews/violet-kinetic.gif) | ![Monochrome Clean Preview](assets/previews/monochrome-clean.gif) |
| [Watch MP4 w/ SFX](assets/samples/crimson-editorial.mp4) | [Watch MP4 w/ SFX](assets/samples/violet-kinetic.mp4) | [Watch MP4 w/ SFX](assets/samples/monochrome-clean.mp4) |

### 3D Podcast Motion Pack (`Hybrid3DStage` + `Three.js`) & White-Label Brand Kit

When a 3D Data Breakdown enters, the speaker's video smoothly **shrinks and docks into a 3D-tilted floating `SPEAKER CAM` container below** over a glowing dark studio dot-grid—zero face obstruction!

| `Hybrid3DStage (3D Dock)` + `Three.js 3D Bar Chart` + `Brand Kit (@handle & Source Credit)` |
| :---: |
| ![3D Podcast Motion Preview](assets/previews/3d-podcast-motion.gif) |
| [Watch 3D MP4 w/ SFX](assets/samples/3d-podcast-motion.mp4) |

#### 10 Topic-Matched Reusable Three.js 3D Variants (`scaffold_3d_pack.py`)

Never repeat a bar chart on every podcast clip—pick the exact 3D metaphor matching the topic (`donut-gauge`, `globe-pins`, `comparison-scale`, `anatomy-capsule`, `money-stack`, `brain-nodes`, `timeline-path`, `social-feed`, `bar-chart`, `phone-mockup`):

![10-Variant Three.js 3D Gallery](assets/previews/3d-variants-gallery.png)

#### 2.5D & Cinematic Documentary Engine — Native 9:16 Shorts & 16:9 YouTube Long (`prism-casefile` v2.5)

Anti-monotone, pure Remotion 4 + SVG documentary kit that **auto-adapts to both `9:16` Shorts and `16:9` YouTube Long (`1920×1080` / `1280×720`)**: **4 era/mood visual styles** (`noir-crime`, `keraton-manuscript`, `cold-archive`, `sepia-folklore`), **11 reusable scenes** (`chapter-title`, `video-broll` for weaving muted YouTube footage via `fetch_broll.py`, `fullbleed-cinema`, `photo-collage`, `split-compare`, `quote-manuscript`, `photo-dossier`, `evidence-board`, `redacted-doc`, `radar-map`, `timeline-log`), **3 Cover & `1280×720` YouTube Thumbnail layouts**, flat local-photo ingest, auto `00:00` YouTube chapters (`export_chapters.py`), and auto-ducked `tense-pulse` BGM:

![2.5D Mystery Investigation Casefile Gallery](assets/previews/casefile-mystery-preview.png)

![YouTube Long 16:9 Documentary Preview](assets/previews/youtube-long-16x9-preview.png)

---

## Why Prism Cut? (vs Remotion Only & Standalone Auto-Clippers)

| Capability | Remotion Skills Only | Standalone Auto-Clippers *(AutoClip / OpusClip)* | **Prism Cut + Remotion 4** |
| :--- | :--- | :--- | :--- |
| Infrastructure required | Node.js | FastAPI + Redis + Celery / paid SaaS subscription | **Zero servers, zero Redis, zero extra LLM API keys** |
| URL ingest & viral highlight scoring | Manual | Full video download + external LLM API | **`fetch_media.py` (subs-first + section-only HD)** + your AI agent scores highlights `0–100` |
| Smart `16:9 → 9:16` reframe | Manual crop | Face-tracking crop | **`smart_crop.py`** (OpenCV EMA face tracking + automatic **2-speaker podcast split** + FFmpeg fallback) |
| Studio voice cleanup (`-14 LUFS`) & auto-cut | Manual FFmpeg | Basic cut only | **`enhance_audio.py`** (`podcast`/`natural` `-14 LUFS`) + **`detect_cuts.py`** + **`process_captions.py`** (ID/EN fillers) |
| Visual polish & motion graphics | Build from scratch every video | Flat burned FFmpeg subtitles | **6 themes + 4 templates + custom hex (live Zod)**, Text Behind Subject, `CounterStat`, `ChapterBar`, B-roll split, offline SFX |
| 3D Podcast & Explainer Depth | Manual `@remotion/three` wiring | Not supported | **10-Variant Reusable Three.js 3D Pack (`scaffold_3d_pack.py`)** + `Hybrid3DStage` dock-and-expand (`donut-gauge`, `globe-pins`, `comparison-scale`, `timeline-path`, `anatomy-capsule`, `money-stack`, `social-feed`, `brain-nodes`, `bar-chart`, `phone-mockup`) |
| Faceless Script-to-Video (No Camera) | Manual TTS + sync | Not supported | **Workflow C (`Prism Diorama` 3D Engine)** — free neural VO (`edge-tts`) or **BYO-VO (`--vo-file`)**, **reusable volumetric 3D miniature stages (`scaffold_diorama.py`)**, ~45-line scene plan (~90% fewer tokens, 0 AI images!) |
| Channel / client branding | Hardcode per video | Paid watermark removal | **100% White-Label Multi-Brand DNA (`init_brand.py --archetype`)** — distinct typography, pacing & layouts per channel (podcast vs politics vs storytelling), logo, `@handle`, auto `Source:` credit |
| Cover thumbnail & posting assets | Manual | Basic frame capture | **Auto `PrismCover` `<Still>` PNG** + branded `publish-kit.md` (titles, caption, bio link, hashtags) |

---

## Built-In Color Themes & Templates

| Theme Preset | Primary | Secondary | Vibe |
| :--- | :--- | :--- | :--- |
| `citrus-pulse` | `#FF6B00` | `#FFB300` | Vibrant warm orange, snappy high-energy |
| `emerald-bounce` | `#10B981` | `#A3E635` | Fresh emerald/lime, smooth rubbery bounce |
| `cobalt-spark` | `#2563EB` | `#38BDF8` | Sharp electric blue/cyan, SaaS & AI explainer |
| `crimson-noir` | `#E11D48` | `#FB7185` | Dark cinematic contrast with crimson glow |
| `noir-dossier` | `#DC2626` | `#F59E0B` | Investigative parchment & dark obsidian archive with crimson/amber spotlight |
| `violet-neon` | `#7C3AED` | `#EC4899` | Bold purple/magenta, creative & trend-forward |
| `monochrome-clean` | `#FFFFFF` | `#D4D4D8` | Clean minimalist Apple/iPhone editorial look |
| `custom` | Any hex | Any hex | Override any color token live in Remotion Studio |

| Layout Template | Best For |
| :--- | :--- |
| `clean-modern` | Everyday talking-head tips with pill-highlighted captions & frosted callout cards |
| `pop-kinetic` | High-energy hooks & viral reels with bold outline captions & dynamic punch-in cuts |
| `split-broll` | Product demos & storytelling with framed split-screen B-roll cutaways over continuous voiceover |
| `editorial-frame` | Authority clips with subtle vignette/color grade & refined lower-third callouts |
| `case-dossier` | Mystery, true-crime & investigative Shorts with 2.5D evidence boards, redacted docs, radar maps & timelines |

---

## Prerequisites

### Required
- **Node.js (18+)** & `npx` (Remotion Studio & rendering)
- **FFmpeg & FFprobe** in `PATH` (`-14 LUFS` voice cleanup, adaptive silence auto-cut, 2-speaker podcast split)
- **Python 3.10+** (standard library only for all core scripts)

### Recommended & Optional
- **Official Remotion Agent Skills** *(Recommended)* — handles scaffolding, Whisper transcription, Studio preview, and rendering:
  ```bash
  npx skills add remotion-dev/skills
  ```
- **For Clips (Workflow A/B): a transcriber** — one of:
  - `whisper.cpp` *(recommended: far better Indonesian, GPU on Metal/CUDA/Vulkan)*: `brew install whisper-cpp` (macOS), the `whisper-bin` zip from [releases](https://github.com/ggml-org/whisper.cpp/releases) (Windows), or a cmake build (Linux), then `python scripts/fetch_whisper_model.py` once
  - `openai-whisper` (`pipx install openai-whisper`): CPU fallback, `small` model by default
- **For Long-Form URL Clipper Mode** *(Optional)*:
  - `yt-dlp` (`pip install -U yt-dlp`) — enables direct YouTube/podcast URL fetching & section-only downloads
  - `opencv-python` (`pip install "opencv-python-headless<5"`; OpenCV 5 dropped the Haar cascades) — unlocks active EMA face-tracking in `smart_crop.py` *(falls back cleanly to pure FFmpeg center/podcast-split if omitted)*
- **For Faceless Script-to-Video Mode** *(Optional)*:
  - `edge-tts` (`pip install -U edge-tts`) — free Microsoft Neural voices (Indonesian, English, etc.) with exact word-level caption timestamps

---

## Installation

### Universal One-Line Skill CLI
```bash
npx skills add evanabaddon/prism-cut
```

### One-Line Installer Scripts (Antigravity, Claude Code, Cursor, Codex, Project)

**Windows (PowerShell):**
```powershell
# Default: Google Antigravity (~/.gemini/config/skills/prism-cut)
irm https://raw.githubusercontent.com/evanabaddon/prism-cut/main/install.ps1 | iex
```

**macOS / Linux (Bash):**
```bash
# Default: Google Antigravity
curl -fsSL https://raw.githubusercontent.com/evanabaddon/prism-cut/main/install.sh | bash

# Or target Claude Code, Cursor, Codex, or current project (.agents/skills/prism-cut):
curl -fsSL https://raw.githubusercontent.com/evanabaddon/prism-cut/main/install.sh | bash -s -- --target claude
curl -fsSL https://raw.githubusercontent.com/evanabaddon/prism-cut/main/install.sh | bash -s -- --target cursor
curl -fsSL https://raw.githubusercontent.com/evanabaddon/prism-cut/main/install.sh | bash -s -- --target codex
curl -fsSL https://raw.githubusercontent.com/evanabaddon/prism-cut/main/install.sh | bash -s -- --target project
```

The installers finish by running the dependency check below.

### Check & Install Dependencies (`prism.py doctor`)
Run it from the folder that will hold `prism-clips/` (macOS, Linux and Windows):
```bash
python3 scripts/prism.py doctor            # what is installed, what is missing, the exact fix for your OS
python3 scripts/prism.py doctor --install  # pip-installs yt-dlp, OpenCV<5, edge-tts and fetches the whisper.cpp model
```
`--install` uses the Python that runs `prism.py`; when that Python is externally managed (Homebrew, Debian: PEP 668)
it creates `prism-clips/_venv` and installs there; run `prism.py` with the Python it prints. FFmpeg, Node and
whisper.cpp come from your OS package manager: `doctor` prints the `brew` / `apt` / `winget` command.

---

## Production Quickstart: Podcast URL -> Ready-to-Upload Clips

```bash
cd ~                                   # projects go to ./prism-clips
python3 <SKILL_DIR>/scripts/prism.py batch my-episode --url "<YOUTUBE_URL>" --count 3
```
1. **Shortlist (exit 3).** The episode transcript (YouTube subtitles, or whisper on the audio) is scored; pick the
   clips by writing `prism-clips/my-episode/highlights.json` (`startTime`, `endTime`, `suggestedHookTitle`,
   `viralReason`), then run the same command again.
2. **Plan (exit 3).** Each clip is downloaded (only its section), cropped to the speaker, cleaned, transcribed and
   drafted. Review `src/data/plan.json` / `cover.json` per clip; add `"captionFixes": {"heard": "right"}` for words the
   transcript got wrong, then run again (or add `--accept-draft` to keep the drafts).
3. **Deliver.** Rendered, QA-checked clips land in `prism-clips/my-episode-0N/ready-to-upload/` (MP4, cover, SRT,
   publish kit); `prism-clips/my-episode/index.html` shows them side by side.

- **YouTube "confirm you're not a bot":** retry later, or let yt-dlp use your browser session:
  `PRISM_YTDLP_COOKIES_FROM_BROWSER=chrome` (or `firefox`, `safari`, `brave`, `edge`) in front of the command.
- **Captions** are respelled from the episode's YouTube subtitles when it has them (misheard words, skipped phrases);
  without subtitles, `captionFixes` is the way to fix them.
- **QA `PASS_WITH_WARNINGS`** renders fine but read the warning: `No face in frame at …` means the crop left the
  speaker there; open `out/qa-contact-sheet.png`.

## Usage Examples

Ask your AI agent naturally:

- **Faceless Script-to-Video (Zero-Image 3D Default):** *"Use `prism-cut` Workflow C to turn this motivational script into a 9:16 Three.js 3D atmospheric Short with `id-ID-ArdiNeural` voice (or my `vo.wav`), ambient pad BGM, and editorial captions."*
- **Viral Podcast Clipper:** *"Use `prism-cut` on `https://youtube.com/watch?v=...` — score the top 4 viral moments, download them, apply 2-speaker podcast split + `Hybrid3DStage`, and generate cover PNGs + publish kit."*
- **Direct Talking-Head Polish:** *"Use `prism-cut` to clean `raw.mp4` to -14 LUFS, auto-cut silence & fillers, add `cobalt-spark` + `split-broll`, and generate offline SFX."*

### Standalone Helper Scripts

```bash
# One-command orchestrator: script (or your own VO) -> Casefile/Diorama MP4, cover, SRT, chapters & publish kit (resumable)
python scripts/prism.py new my-mystery --engine casefile --script script.txt --title "Jejak Terakhir di Stasiun Tugu"
python scripts/prism.py run my-mystery   # stops after drafting src/data/plan.json (exit 3); author it, then run again
# Workflow A/B through the same orchestrator: your footage or a podcast URL -> reframed, cleaned, cut, captioned clip
python scripts/prism.py new podcast-ep12 --engine clip --url "<YOUTUBE_URL>" --language id
python scripts/prism.py new talk-01 --engine clip --source raw-talk.mp4 --keywords "gratis,3 langkah"
# N clips from one episode in one go: shortlist once, pick N, one resumable project per clip
python scripts/prism.py batch podcast-ep12 --url "<YOUTUBE_URL>" --count 3 --brand my-channel
# Local word-level transcription (whisper.cpp or openai-whisper) -> Remotion Caption[] JSON + SRT
python scripts/transcribe.py public/raw-clean.mp4 --language id --out src/data/captions.json --srt out/subtitles.srt
# Better Indonesian captions: install whisper.cpp (macOS: brew install whisper-cpp; Windows: release zip; Linux: build with
# cmake), then fetch the turbo model once; prism.py uses it from prism-clips/_models automatically
python scripts/fetch_whisper_model.py

# 0. Create/manage reusable white-label channel or client Brand Kits
python scripts/init_brand.py --slug my-channel --channel-name "My Channel" --handle "@mychannel" --platform youtube --theme citrus-pulse --source-credit
python scripts/init_brand.py --list

# 1. Fetch YouTube metadata + subtitles only (Stage 1 viral scoring)
python scripts/fetch_media.py "<YOUTUBE_URL>" --subs-only --out-dir public/source --filename episode

# 2. Download ONLY the winning highlight window in HD (Stage 2)
python scripts/fetch_media.py "<YOUTUBE_URL>" --section "00:14:22-00:15:14" --out-dir public --filename raw

# 3. Smart 16:9 -> 9:16 face-tracking crop or 2-speaker podcast split
python scripts/smart_crop.py public/raw.mp4 --mode auto --out-track src/data/cropTrack.json --out-video public/raw-vertical.mp4

# 4. Clean voice & normalize loudness to -14 LUFS (lossless video copy)
python scripts/enhance_audio.py public/raw-vertical.mp4 --preset podcast --out public/raw-clean.mp4

# 5. Detect silences & generate Remotion cut segments + punch-zoom markers
python scripts/detect_cuts.py public/raw-clean.mp4 --min-silence 0.45 --fps 30 --out src/data/cuts.json

# 6. Strip ID/EN filler words & auto-highlight metrics/keywords
python scripts/process_captions.py src/data/captions.json --lang both --keywords "AI,gratis" --out src/data/captions-enriched.json

# 6b. Exact Timeline Sync: remap captions + SRT across cuts AND word-anchor 3D/callout cues (±0ms drift!)
python scripts/sync_timeline.py src/data/captions-enriched.json --cuts src/data/cuts.json --video public/raw-clean.mp4 --fps 30 --anchor "chart1:15 kilo:4.5" --out src/data/timeline-synced.json --export-srt out/subtitles.srt

# 7. Synthesize 5 offline royalty-free WAV SFX cues
python scripts/generate_sfx.py --out-dir public/sfx

# 8. Faceless Script-to-Video: tagged script -> neural TTS (-14 LUFS) + storyboard + auto-ducked 4-mood BGM
#    (Add --vo-file path/to/my-vo.mp3 to use your own pre-recorded voiceover instead!)
#    (--bgm-mood: warm-piano | tense-pulse | hopeful-dawn | documentary-minimal)
python scripts/generate_tts.py script.txt --voice id-ID-ArdiNeural --rate -6 --generate-ambient-bgm --bgm-mood warm-piano --duck-bgm --out-dir public/audio

# 8b. Exact-length BGM bed (4 moods or your track, gapless crossfaded loops), leveled & ducked against the edited clip
python scripts/mix_bgm.py --voice public/raw-clean.mp4 --timeline src/data/timeline-synced.json --bgm my-track.mp3 --out public/audio/bgm-bed.wav

# 9. Link project to the shared single-install Remotion + Three.js runtime (0 npm install, 0 MB duplicate disk!)
python scripts/setup_runtime.py --link prism-clips/my-video/remotion-project

# 10. Scaffold the reusable Prism Diorama 3.1 3D Engine (0 tokens to reuse across every new Short!)
python scripts/scaffold_diorama.py prism-clips/my-video/remotion-project/src

# 10b. Or scaffold the 2.5D & 16:9 YouTube Long Casefile Engine (11 scenes, 4 styles, 3 cover/thumbnail layouts!)
python scripts/scaffold_casefile.py prism-clips/my-mystery/remotion-project/src

# 10c. YouTube Long B-Roll Fetcher (section-only muted 30fps CFR 1920x1080) & Auto Chapters / Lossless Concat
python scripts/fetch_broll.py --url "<YOUTUBE_URL>" --section "00:01:12-00:01:24" --name broll-01 --size 1920x1080 --out-dir public/broll
python scripts/export_chapters.py --scenes src/data/chapters.json --fps 30 --out ready-to-upload/chapters.txt

# 10d. Validate a Casefile/Diorama plan JSON before rendering (schema, gaps/overlaps, captions, missing public/ assets)
python scripts/validate_plan.py prism-clips/my-mystery/remotion-project/src/data/plan.json --public-dir prism-clips/my-mystery/remotion-project/public

# 11. Zero-token Automated Render QA Gate (black/frozen frames, A/V sync, -14 LUFS) + 3x2 Contact Sheet PNG
python scripts/verify_render.py out/video.mp4 --contact-sheet out/qa-contact-sheet.png
```

---

## Repository Structure

```text
prism-cut/
├── SKILL.md                                  # Main agent skill (Workflow A + B + C)
├── README.md                                 # English documentation & live showcase
├── README.id.md                              # Indonesian documentation (Bahasa Indonesia)
├── LICENSE                                   # MIT License
├── install.ps1 / install.sh                  # Multi-agent 1-line installers
├── assets/
│   ├── previews/*.gif                        # Lightweight animated previews for README gallery
│   └── samples/*.mp4                         # Rendered 720x1280 9:16 samples with offline SFX
├── references/
│   ├── brand-kit.md                          # White-label Brand Kit schema, watermark, source credit & agency workflow
│   ├── threejs-3d-pack.md                    # 2-tier 3D Motion Pack (Hybrid3DStage + Three.js BarChart3D/PhoneMockup3D/LogoMedallion3D)
│   ├── themes-and-templates.md               # 6 color presets, 4 templates, safe zones & Zod schema
│   ├── components-and-sfx.md                 # Core Remotion 4 component blueprints & SFX mix map
│   ├── viral-effects-and-components.md       # Text Behind Subject, CounterStat, ChapterBar, CTA End-Card
│   ├── multiplatform-and-bilingual.md        # 9:16 / 4:5 / 1:1 / 16:9 safe zones & dual-language captions
│   ├── longform-clipper.md                   # AI Viral Scorer (0-100), face-track crop, cover still & publish kit
│   ├── faceless-script-to-video.md           # Workflow C: zero-image Three.js 3D default, tagged script, TTS/BYO-VO & ambient BGM
│   ├── casefile-mystery.md                   # 2.5D Mystery/Investigation documentary kit (red-string board, redacted doc, radar map, timeline)
│   └── prism-diorama-3d.md                   # Original Prism Diorama 3D Engine (volumetric lighting, stages, ~90% token savings)
├── dev/                                      # Self-check harness: bash dev/check.sh [--render] [--e2e] (CLI smoke, validator fixtures, strict tsc, stills, prism.py end-to-end)
├── templates/
│   ├── prism-3d-pack/                        # Reusable 10-variant Three.js 3D motion visuals (scaffold_3d_pack.py)
│   ├── prism-clip/                           # Talking-head / podcast clip engine: cut segments, word captions (3 layouts x 7 themes), hook, callouts, brand, CTA, cover (scaffold_clip.py)
│   ├── prism-casefile/                       # Reusable 2.5D mystery/investigation documentary engine (scaffold_casefile.py)
│   └── prism-diorama/                        # Reusable Three.js volumetric diorama engine (copied via scaffold_diorama.py)
└── scripts/
    ├── init_brand.py                         # White-label multi-channel/client Brand Kit manager
    ├── setup_runtime.py                      # Single-install shared Remotion + Three.js runtime linker (zero npm reinstall!)
    ├── scaffold_3d_pack.py                   # 1-command installer for 10-variant Three.js 3D podcast/explainer visuals
    ├── scaffold_clip.py                      # Installs the Prism Clip engine into src/clip/ (prism.py --engine clip does it for you)
    ├── scaffold_casefile.py                  # 1-command installer for 2.5D mystery/investigation casefile templates
    ├── scaffold_diorama.py                   # 1-command installer for the reusable Prism Diorama 3D engine
    ├── fetch_media.py                        # Bandwidth-smart yt-dlp subtitle & section-only downloader
    ├── fetch_broll.py                        # YouTube Long B-roll section fetcher (muted 30fps CFR 1920x1080 + source credit metadata)
    ├── export_chapters.py                    # Auto YouTube 00:00 chapter exporter & lossless chunked MP4 concatenator
    ├── smart_crop.py                         # 16:9 -> 9:16 OpenCV EMA face tracker & 2-speaker podcast split
    ├── enhance_audio.py                      # Two-pass -14 LUFS voice cleaner & normalizer
    ├── detect_cuts.py                        # Adaptive FFmpeg silence detector & cut-list generator
    ├── process_captions.py                   # ID/EN filler-word filter, keyword highlighter & SRT exporter
    ├── generate_hook_tts.py                  # Optional 2-4s -14 LUFS TTS Hook Cold-Open generator for podcast/talking-head intros
    ├── sync_timeline.py                      # Exact cut-remapped subtitle, SRT, optional cold-open offset & word-anchored 3D sync engine
    ├── generate_tts.py                       # Tagged script -> Edge Neural TTS + word timestamps + 4-mood auto-ducked BGM
    ├── mix_bgm.py                            # Exact-length BGM bed: 4 moods or your track, gapless loops, leveled & speech-ducked
    ├── transcribe.py                         # Local word-level Whisper transcription (whisper.cpp / openai-whisper) -> Caption[] JSON + SRT
    ├── fetch_whisper_model.py                # Downloads a whisper.cpp ggml model (default large-v3-turbo-q5_0) into prism-clips/_models
    ├── doctor.py                             # Checks / installs every dependency per OS (prism.py doctor)
    ├── score_highlights.py                   # Zero-token Workflow B pre-filter: shortlists 30-65s windows from long .srt/.vtt (rolling auto-subs OK)
    ├── prism.py                              # One-command resumable orchestrator: new / run / status (setup -> audio -> plan -> validate -> render -> qa -> deliver)
    ├── validate_plan.py                      # Pre-render Casefile/Diorama plan validator (schema, timeline, captions, assets)
    ├── verify_render.py                      # Zero-token render QA gate (black/frozen frames, A/V sync, -14 LUFS) + 3x2 contact sheet
    └── generate_sfx.py                       # Zero-dependency offline WAV SFX synthesizer
```

---

## License

MIT — see [LICENSE](LICENSE).
