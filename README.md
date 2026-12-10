# Prism Cut

Hybrid short-form video editing skill and multi-theme motion design pack built for AI coding agents (**Google Antigravity**, **Claude Code**, etc.) on top of **Remotion 4** and **FFmpeg**.

Turn raw talking-head footage into polished **9:16 TikTok / Instagram Reels / YouTube Shorts** videos via natural-language prompts—complete with adaptive silence auto-cutting, word-level dynamic captions, punch-in zooms, hook banners, floating callout cards, voice-preserving B-roll cutaways, and offline synthesized sound effects.

---

## Features

- **Adaptive Auto-Cut Silence (`scripts/detect_cuts.py`)**: Uses FFmpeg EBU R128 `loudnorm` + `silencedetect` to measure your clip's loudness automatically, remove dead air with breathing padding, and output Remotion-ready frame segments (`trimBeforeFrames`, `durationInFrames`, `punchZoom`).
- **6 Built-In Color Themes + Full Custom Hex Support**: Not locked to a single color—pick a preset or override any hex color (`primary`, `secondary`, `text`, `surface`) via prompt or live inside Remotion Studio's Zod props panel.
- **4 Selectable Layout Templates**: Switch cleanly between modern minimal, high-energy pop kinetic, B-roll split cutaway, or warm/cool editorial framing.
- **9:16 Social Safe Zones Built In**: Keeps captions, hook banners, and callout cards clear of TikTok / Reels / Shorts UI overlays.
- **Zero-Dependency Offline SFX Generator (`scripts/generate_sfx.py`)**: Synthesizes clean royalty-free WAV cues (`pop.wav`, `bloop.wav`, `whoosh.wav`, `ding.wav`, `click.wav`) with Python stdlib—no paid SFX packs or internet required.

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
| `split-broll` | Product demos & storytelling with framed B-roll cutaways over continuous voiceover |
| `editorial-frame` | Authority clips with subtle vignette/color grade & refined lower-third callouts |

---

## Prerequisites

- **Node.js** (18+) & `npx`
- **FFmpeg** & **FFprobe** available in `PATH`
- **Python 3.10+** (standard library only—no `pip install` needed)
- **Remotion Agent Skills** installed alongside this skill (`remotion-best-practices`, `remotion-create`, `remotion-captions`, `remotion-markup`, `remotion-interactivity`, `remotion-studio`, `remotion-render`)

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

- *"Use `prism-cut` to edit `raw.mp4` with the `cobalt-spark` theme and `clean-modern` template."*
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
├── README.md                          # Documentation & setup guide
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
