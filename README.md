# Prism Cut

> **English** | [Bahasa Indonesia](README.id.md)

Multi-theme hybrid short-form video editing skill for AI coding agents (**Google Antigravity**, **Claude Code**, **Codex**, etc.) built on top of **Remotion 4** and **FFmpeg**.

Turn raw talking-head footage into polished **9:16 TikTok / Instagram Reels / YouTube Shorts** videos via natural-language prompts—complete with adaptive silence auto-cutting, word-level dynamic captions, punch-in zooms, hook banners, floating callout cards, voice-preserving B-roll cutaways, and offline synthesized sound effects.

---

## Live Showcase

All six built-in color themes and all four layout templates below were rendered directly with **Remotion 4** using `prism-cut`'s theme tokens, layout templates, and zero-dependency offline SFX (`scripts/generate_sfx.py`).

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

If you already installed the official **Remotion Agent Skills**, you might wonder what `prism-cut` adds.

Official Remotion skills teach your AI agent **how to write valid Remotion code** (APIs, syntax, Studio, rendering). **Prism Cut** sits on top as an **opinionated short-form editing pipeline & design system**, so you don't have to re-explain your editing workflow, color tokens, safe zones, zoom pacing, or sound design in every prompt.

| Capability | Official Remotion Skills Only | Remotion + Prism Cut |
| :--- | :--- | :--- |
| Remotion 4 API & markup best practices | Included | Composes directly with official skills (no duplication) |
| Adaptive silence removal (dead air auto-cut) | Manual FFmpeg commands per session | **Bundled `detect_cuts.py`** (EBU R128 loudness + breathing padding + punch-zoom JSON) |
| Sound effects (SFX) ready offline | Manual download / external URLs | **Bundled `generate_sfx.py`** synthesizes `pop`, `bloop`, `whoosh`, `ding`, `click` WAVs locally |
| Reusable visual themes & custom colors | Build from scratch every video | **6 curated themes + custom hex overrides** exposed live in Remotion Studio (Zod) |
| Layout templates & 9:16 social safe zones | Specify margins every prompt | **4 layout templates** (`clean-modern`, `pop-kinetic`, `split-broll`, `editorial-frame`) with TikTok/Reels/Shorts safe-zone guardrails |

---

## Built-In Color Themes

| Theme Preset | Primary | Secondary | Vibe |
| :--- | :--- | :--- | :--- |
| `citrus-pulse` | `#FF6B00` | `#FFB300` | Vibrant warm orange, snappy high-energy |
| `emerald-bounce` | `#10B981` | `#A3E635` | Fresh emerald/lime, smooth rubbery bounce |
| `cobalt-spark` | `#2563EB` | `#38BDF8` | Sharp electric blue/cyan, SaaS & AI explainer |
| `crimson-noir` | `#E11D48` | `#FB7185` | Dark cinematic contrast with crimson glow |
| `violet-neon` | `#7C3AED` | `#EC4899` | Bold purple/magenta, creative & trend-forward |
| `monochrome-clean` | `#FFFFFF` | `#D4D4D8` | Clean minimalist Apple/iPhone editorial look |
| `custom` | Any hex | Any hex | Override any color token live in Remotion Studio |

## Layout Templates

| Template | Best For |
| :--- | :--- |
| `clean-modern` | Everyday talking-head tips with pill-highlighted captions & frosted callout cards |
| `pop-kinetic` | High-energy hooks & viral reels with bold outline captions & dynamic punch-in cuts |
| `split-broll` | Product demos & storytelling with framed split-screen B-roll cutaways over continuous voiceover |
| `editorial-frame` | Authority clips with subtle vignette/color grade & refined lower-third callouts |

---

## Prerequisites

### Required
- **Node.js (18+)** & `npx` (for Remotion rendering & Studio)
- **FFmpeg & FFprobe** available in `PATH` (for adaptive silence auto-cutting)
- **Python 3.10+** (standard library only—no `pip install` needed)

### Recommended
- **Official Remotion Agent Skills** — `prism-cut` delegates Remotion scaffolding, Whisper caption transcription, Studio previews, and MP4 rendering to the official Remotion skills so instructions never go stale or conflict:
  ```bash
  npx skills add remotion-dev/skills
  ```
  *(In Google Antigravity, you can also enable the built-in/official **Remotion** plugin.)*

---

## Installation

### Google Antigravity (Global — Available in All Workspaces)

```bash
git clone https://github.com/evanabaddon/prism-cut.git ~/.gemini/config/skills/prism-cut
```

On Windows (PowerShell):

```powershell
git clone https://github.com/evanabaddon/prism-cut.git "$env:USERPROFILE\.gemini\config\skills\prism-cut"
```

### Project-Local Workspace

```bash
git clone https://github.com/evanabaddon/prism-cut.git .agents/skills/prism-cut
```

---

## Usage Examples

Ask your AI agent naturally:

- *"Use `prism-cut` to edit `raw.mp4` with the `cobalt-spark` theme and `split-broll` template."*
- *"Edit this talking-head clip using `prism-cut`, template `pop-kinetic`, custom colors `#FF2E93` and `#FFE600`, and add callout cards for the 3 main tips."*
- *"Auto-cut dead air from `clip.mov`, generate offline SFX, and open Remotion Studio preview."*

### Standalone Helper Scripts

Detect silences and generate Remotion cut segments:

```bash
python scripts/detect_cuts.py public/raw.mp4 --min-silence 0.45 --pad-before 0.08 --pad-after 0.10 --fps 30 --out src/data/cuts.json
```

Generate offline tactile SFX WAV files:

```bash
python scripts/generate_sfx.py --out-dir public/sfx
```

---

## Repository Structure

```text
prism-cut/
├── SKILL.md                           # Main agent skill workflow
├── README.md                          # English documentation & live showcase
├── README.id.md                       # Indonesian documentation (Bahasa Indonesia)
├── assets/
│   ├── previews/*.gif                 # Lightweight animated previews for README gallery
│   └── samples/*.mp4                  # Rendered 720x1280 9:16 sample videos with offline SFX
├── references/
│   ├── themes-and-templates.md        # Color presets, templates, safe zones & Zod schema
│   └── components-and-sfx.md          # Remotion 4 component blueprints & SFX mix map
└── scripts/
    ├── detect_cuts.py                 # Adaptive FFmpeg silence detector & cut-list generator
    └── generate_sfx.py                # Zero-dependency offline WAV SFX synthesizer
```

---

## License

MIT
