# Prism Cut

> **English** | [Bahasa Indonesia](README.id.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Remotion 4](https://img.shields.io/badge/Remotion-4.x-0B84F3.svg)](https://remotion.dev)
[![FFmpeg](https://img.shields.io/badge/FFmpeg-Auto--Cut%20%26%20--14%20LUFS-007808.svg)](https://ffmpeg.org)
[![Multi-Agent Skill](https://img.shields.io/badge/Agents-Antigravity%20%7C%20Claude%20Code%20%7C%20Cursor%20%7C%20Codex-7C3AED.svg)](#installation)

Multi-theme hybrid video editing skill & motion design system for AI coding agents built on top of **Remotion 4** and **FFmpeg**.

Turn raw talking-head footage into studio-grade **TikTok / Reels / YouTube Shorts (`9:16`), IG/LinkedIn Feed (`4:5`), Square (`1:1`), or YouTube (`16:9`)** edits via natural-language prompts—complete with **`-14 LUFS` voice cleanup**, **adaptive silence & filler-word auto-cutting**, **word-synced & bilingual captions**, **Text Behind Subject**, **animated stat counters**, **chapter progress bars**, **CTA end-cards**, **split-screen B-roll cutaways**, and **zero-dependency offline SFX**.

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

---

## Why Prism Cut (Even If You Already Have Remotion)?

Official Remotion Agent Skills teach your AI agent **how to write valid Remotion code** (APIs, syntax, Studio, rendering). **Prism Cut** sits cleanly on top as an **opinionated creator editing pipeline & design system**, so you never have to re-prompt your audio chain, silence-cut parameters, safe zones, color tokens, or viral motion patterns from scratch.

| Capability | Official Remotion Skills Only | Remotion + Prism Cut |
| :--- | :--- | :--- |
| Remotion 4 API & markup best practices | Included | Composes cleanly with official skills (zero duplication) |
| Studio voice cleanup & `-14 LUFS` loudness | Manual FFmpeg setup each time | **Bundled `enhance_audio.py`** (`podcast`/`natural` voice chain + lossless `-c:v copy`) |
| Adaptive silence removal (dead air auto-cut) | Manual commands per video | **Bundled `detect_cuts.py`** (EBU R128 loudness + breathing padding + punch-zoom JSON) |
| Filler-word cut + keyword highlight + `.srt` | Manual transcript cleanup | **Bundled `process_captions.py`** (ID/EN fillers, auto-highlight numbers/currencies, `.srt` export) |
| Offline tactile sound effects (SFX) | Hunt/download packs manually | **Bundled `generate_sfx.py`** synthesizes `pop`, `bloop`, `whoosh`, `ding`, `click` WAVs locally |
| Themes, templates & live Studio color picker | Build from scratch every video | **6 curated themes + 4 templates + custom hex overrides** exposed via Zod in Studio |
| Viral motion & multi-platform safe zones | Re-specify every prompt | **Text Behind Subject**, `CounterStat`, `ChapterProgressBar`, `CtaEndCard`, **Bilingual Captions**, & `9:16` / `4:5` / `1:1` / `16:9` safe zones |

---

## Built-In Color Themes & Templates

| Theme Preset | Primary | Secondary | Vibe |
| :--- | :--- | :--- | :--- |
| `citrus-pulse` | `#FF6B00` | `#FFB300` | Vibrant warm orange, snappy high-energy |
| `emerald-bounce` | `#10B981` | `#A3E635` | Fresh emerald/lime, smooth rubbery bounce |
| `cobalt-spark` | `#2563EB` | `#38BDF8` | Sharp electric blue/cyan, SaaS & AI explainer |
| `crimson-noir` | `#E11D48` | `#FB7185` | Dark cinematic contrast with crimson glow |
| `violet-neon` | `#7C3AED` | `#EC4899` | Bold purple/magenta, creative & trend-forward |
| `monochrome-clean` | `#FFFFFF` | `#D4D4D8` | Clean minimalist Apple/iPhone editorial look |
| `custom` | Any hex | Any hex | Override any color token live in Remotion Studio |

| Layout Template | Best For |
| :--- | :--- |
| `clean-modern` | Everyday talking-head tips with pill-highlighted captions & frosted callout cards |
| `pop-kinetic` | High-energy hooks & viral reels with bold outline captions & dynamic punch-in cuts |
| `split-broll` | Product demos & storytelling with framed split-screen B-roll cutaways over continuous voiceover |
| `editorial-frame` | Authority clips with subtle vignette/color grade & refined lower-third callouts |

---

## Prerequisites

### Required
- **Node.js (18+)** & `npx` (for Remotion Studio & rendering)
- **FFmpeg & FFprobe** available in `PATH` (for `-14 LUFS` voice cleanup & adaptive silence cutting)
- **Python 3.10+** (standard library only—zero `pip install` needed)

### Recommended
- **Official Remotion Agent Skills** — `prism-cut` delegates Remotion scaffolding, Whisper transcription, Studio preview, and MP4 export to the official skills:
  ```bash
  npx skills add remotion-dev/skills
  ```
  *(In Google Antigravity, you can also enable the official **Remotion** plugin.)*

---

## Installation

### Universal One-Line Skill CLI (Works Across Supported Agents)
```bash
npx skills add evanabaddon/prism-cut
```

### One-Line Installer Scripts (Antigravity, Claude Code, Cursor, Codex, Project)

**Windows (PowerShell):**
```powershell
# Default: Google Antigravity (~/.gemini/config/skills/prism-cut)
irm https://raw.githubusercontent.com/evanabaddon/prism-cut/main/install.ps1 | iex

# Or clone & target Claude Code / Cursor / Codex / Project:
git clone https://github.com/evanabaddon/prism-cut.git "$env:USERPROFILE\.gemini\config\skills\prism-cut"
```

**macOS / Linux (Bash):**
```bash
# Default: Google Antigravity
curl -fsSL https://raw.githubusercontent.com/evanabaddon/prism-cut/main/install.sh | bash

# Target Claude Code, Cursor, Codex, or current project (.agents/skills/prism-cut):
curl -fsSL https://raw.githubusercontent.com/evanabaddon/prism-cut/main/install.sh | bash -s -- --target claude
curl -fsSL https://raw.githubusercontent.com/evanabaddon/prism-cut/main/install.sh | bash -s -- --target cursor
curl -fsSL https://raw.githubusercontent.com/evanabaddon/prism-cut/main/install.sh | bash -s -- --target codex
curl -fsSL https://raw.githubusercontent.com/evanabaddon/prism-cut/main/install.sh | bash -s -- --target project
```

---

## Usage Examples

Ask your AI agent naturally:

- *"Use `prism-cut` to clean audio to -14 LUFS, auto-cut silence & fillers from `raw.mp4`, and edit with `cobalt-spark` + `split-broll`."*
- *"Edit this clip with `prism-cut`: `pop-kinetic` template, custom colors `#FF2E93` and `#FFE600`, bilingual Indonesian + English captions, an animated `CounterStat` (`340%`), and a CTA end-card."*
- *"Repurpose `raw.mp4` into both `9:16` Shorts and `16:9` YouTube using `prism-cut`, with a Text Behind Subject opening hook."*

### Standalone Helper Scripts

```bash
# 1. Clean raw voice & normalize to -14 LUFS (lossless video copy)
python scripts/enhance_audio.py public/raw.mp4 --preset podcast --out public/raw-clean.mp4

# 2. Detect silences & generate Remotion cut segments + punch-zoom markers
python scripts/detect_cuts.py public/raw-clean.mp4 --min-silence 0.45 --fps 30 --out src/data/cuts.json

# 3. Strip ID/EN filler words, auto-highlight numbers/keywords & export .srt
python scripts/process_captions.py src/data/captions.json --lang both --keywords "AI,gratis" --out src/data/captions-enriched.json --export-srt out/subtitles.srt

# 4. Synthesize 5 offline royalty-free WAV SFX cues
python scripts/generate_sfx.py --out-dir public/sfx
```

---

## Repository Structure

```text
prism-cut/
├── SKILL.md                                  # Main agent skill workflow (v2.0)
├── README.md                                 # English documentation & live showcase
├── README.id.md                              # Indonesian documentation (Bahasa Indonesia)
├── LICENSE                                   # MIT License
├── install.ps1 / install.sh                  # Multi-agent 1-line installers
├── assets/
│   ├── previews/*.gif                        # 6 lightweight animated previews for README gallery
│   └── samples/*.mp4                         # 6 rendered 720x1280 9:16 samples with offline SFX
├── references/
│   ├── themes-and-templates.md               # 6 color presets, 4 templates, safe zones & Zod schema
│   ├── components-and-sfx.md                 # Core Remotion 4 component blueprints & SFX mix map
│   ├── viral-effects-and-components.md       # Text Behind Subject, CounterStat, ChapterBar, CTA End-Card
│   └── multiplatform-and-bilingual.md        # 9:16 / 4:5 / 1:1 / 16:9 safe zones & dual-language captions
└── scripts/
    ├── enhance_audio.py                      # Two-pass -14 LUFS voice cleaner & normalizer
    ├── detect_cuts.py                        # Adaptive FFmpeg silence detector & cut-list generator
    ├── process_captions.py                   # ID/EN filler-word filter, keyword highlighter & SRT exporter
    └── generate_sfx.py                       # Zero-dependency offline WAV SFX synthesizer
```

---

## License

MIT — see [LICENSE](LICENSE).
