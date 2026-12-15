# Prism Cut — Long-Form / Podcast Viral Clipper Mode

Turn any long YouTube video, podcast, webinar, or 16:9 interview into viral
9:16 motion-graphics Shorts—without running Redis/Celery servers or paying for
extra LLM API keys. Your AI agent performs viral highlight scoring directly.

---

## 1. Two-Stage Bandwidth-Smart Ingestion (`scripts/fetch_media.py`)

Never download a full 2-hour 4K video just to clip one 45-second moment:

1. **Stage 1 — Metadata & Subtitles Only (takes ~3 seconds):**
   ```bash
   python "<SKILL_DIR>/scripts/fetch_media.py" "<YOUTUBE_URL>" --subs-only --sub-langs "id,en" --out-dir "public/source" --filename "episode"
   ```
   *(If no subtitles exist on the video, run with `--audio-only` and transcribe locally with `python "<SKILL_DIR>/scripts/transcribe.py" "public/source/episode.m4a" --language id --out "public/source/episode.captions.json"`, then pass that JSON to `score_highlights.py`.)*
2. **Stage 2 — Score & Pick Highlights (Section 2 below):**
   Run `python "<SKILL_DIR>/scripts/score_highlights.py" "public/source/episode.id.srt" --top 8 --out "src/data/highlight-candidates.json"` first: it shortlists sentence-aligned 30–65s windows (hook / payoff / standalone / share signals, rolling auto-subs merged) with ready `section` strings for Stage 3. Score only that shortlist with the rubric below and present the top 3–5 candidate clips to the user (or pick the #1 highest-scoring clip automatically).
3. **Stage 3 — Download ONLY the Winning Clip Window in HD:**
   ```bash
   python "<SKILL_DIR>/scripts/fetch_media.py" "<YOUTUBE_URL>" --section "00:14:22-00:15:14" --out-dir "public" --filename "raw"
   ```

---

## 2. AI Viral Highlight Scorer Rubric (0–100)

When scanning a long-form transcript, extract **3 to 5 standalone segments**
(ideal length: **30s–65s**; never start or end mid-sentence). Score each segment:

| Criterion | Max Points | What to Look For |
| :--- | :---: | :--- |
| **Hook Strength (First 3s)** | `30` | Bold contrarian claim, surprising stat, emotional tension, or direct question |
| **Retention & Story Arc** | `25` | Clear setup -> tension/twist -> concrete takeaway; specific numbers or real examples |
| **Standalone Completeness** | `25` | Makes 100% sense to a cold viewer without context from the full episode |
| **Shareability & Debate** | `20` | Quotable punchline, relatable pain point, or "send this to a friend" utility |

Save ranked results to `src/data/highlights.json`:

```json
[
  {
    "rank": 1,
    "score": 92,
    "startTime": "00:14:22",
    "endTime": "00:15:14",
    "durationSec": 52,
    "suggestedHookTitle": "WHY 90% OF AI PROJECTS FAIL",
    "viralReason": "Strong contrarian opening stat + concrete 3-step fix that stands alone.",
    "recommendedTheme": "citrus-pulse",
    "recommendedTemplate": "clean-modern"
  }
]
```

---

## 3. Smart 16:9 → 9:16 Reframing (`scripts/smart_crop.py`)

Run `smart_crop.py` on the downloaded 16:9 highlight clip:

```bash
python "<SKILL_DIR>/scripts/smart_crop.py" "public/raw.mp4" --mode auto --out-track "src/data/cropTrack.json" --out-video "public/raw-vertical.mp4"
```

- **Active-Speaker Tripod-Locked Tracking (`face-track` — v2.0)**: When `opencv-python` is installed, `smart_crop.py` performs:
  1. **Shot-Boundary Detection** — instantly snaps crop on hard camera angle cuts (never slowly glides across podcast cuts).
  2. **Multi-Angle Face Detection (Frontal + Left/Right Profile)** — tracks 3/4 profile podcast speakers looking at their co-host, not just faces staring straight into the lens.
  3. **Static Wall-Poster Rejection** — filters out zero-motion background posters/product portraits.
  4. **Active-Speaker Motion Energy Scoring** — scores lower-face (mouth/jaw) + upper-torso gesture energy per speaker slot so the camera locks onto **who is actually speaking**, not the biggest silent listener.
  5. **Tripod-Locked Framing + Hysteresis (`--min-hold 2.4`, `--switch-confirm 0.85`, `--switch-style ease|cut`)** — holds rock-steady at the active speaker's median X (`0px` jitter!) and transitions cleanly with a crisp 0.35s S-curve glide (or instant cut) only when another speaker genuinely takes over.
  ```tsx
  // Inside Remotion: sample centerXNorm from cropTrack.keyframes using current frame/timeSec
  style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: `${cxPct}% 50%` }}
  ```
- **Two Speakers (`podcast-split`)**: Automatically detects 2 simultaneous speakers (or force with `--mode podcast-split`) and renders a crisp `1080x1920` top/bottom split-screen with an 8px dark divider—keeping both host and guest visible while captions sit cleanly across the lower third!
- **Built-In Zero-Drift CFR Normalization**: `smart_crop.py` automatically normalizes output video to **constant `30fps` (`-r 30 -fps_mode cfr -g 30`; `-fps_mode` replaces `-vsync`, which FFmpeg 9 removed)** with **`setpts=PTS-STARTPTS` / `asetpts=PTS-STARTPTS`** so Remotion seeking and Whisper timestamps align to `0.000s` with zero VFR drift.

---

## 3.5. Zero-Drift Podcast Sync Law (`scripts/sync_timeline.py`)

Never let subtitles, B-roll, or 3D inserts drift out of sync with a podcast speaker:
1. **Stage-1 YouTube `.srt` is ONLY for highlight scoring** — NEVER reuse it for final captions because `yt-dlp --download-sections` cuts on nearby keyframes (`±0.5s–2.5s` offset). Always transcribe the final normalized `public/raw-clean.mp4` with Whisper word timestamps.
2. **Remap Every Caption & 3D Cue Through `sync_timeline.py`**: Whenever `detect_cuts.py` removes silences (or `<TransitionSeries>` uses transition overlaps), run:
   ```bash
   python "<SKILL_DIR>/scripts/sync_timeline.py" "src/data/captions-enriched.json" \
     --cuts "src/data/cuts.json" --video "public/raw-clean.mp4" --fps 30 --transition-frames 0 \
     --anchor "chart_1:spoken keyword:4.5" \
     --out "src/data/timeline-synced.json" --export-srt "out/subtitles.srt"
   ```
3. **Word-Anchor All 3D Inserts & Callouts**: Never hardcode guessed frames like `dockStartFrame={360}`. Read `dockStartFrame` / `dockEndFrame` directly from `timeline-synced.json` (`visualCues` / `dockWindows`) and use `<OffthreadVideo>` for frame-accurate parallel rendering.
4. **Optional Viral TTS Hook Cold-Open (Off by Default)**: When a podcast clip opens slowly and the user opts in to a 2–3s narrator TTS hook intro:
   - Run `python "<SKILL_DIR>/scripts/generate_hook_tts.py" --text "..." --out-dir public/audio --out-json src/data/hook-tts.json` (`-14 LUFS`, supports `--vo-file` too).
   - Pass `--intro-json src/data/hook-tts.json` to `sync_timeline.py` — automatically prepends hook word captions (`0 → introFrames`) and shifts all main podcast subtitles, `.srt`, and 3D cues by `+introFrames` with zero drift!
   - Render `<HookColdOpen visualStyle="teaser-clip" | "freeze-hook" />` (from `templates/prism-3d-pack/HookColdOpen.tsx`) in `<Sequence from={0} durationInFrames={introFrames}>` and wrap the main clip in `<Sequence from={introFrames}>`. Omit completely for direct live-speaker openings.

---

## 4. Auto Cover Thumbnail (`PrismCover` `<Still>`)

Register a `<Still>` composition in `src/Root.tsx` using the same theme tokens
so every rendered clip automatically gets a high-CTR 9:16 cover frame.

> **Editorial Cover Rule:** Keep cover footers/badges strictly content- or
> show-driven (e.g. `Source: Tirta PengPengPeng`, `#NGOPENK`, `PODCAST HIGHLIGHTS`).
> **Never** print technical/meta hype tags like `3D MOTION EDITION`, `AI EDITED`,
> `MOTION PACK`, or duplicate the channel handle in both the top pill and bottom
> footer simultaneously.

```tsx
import { Still } from "remotion";
// Register alongside your main <Composition>:
<Still
  id="PrismCover"
  component={PrismCover}
  width={1080}
  height={1920}
  defaultProps={{
    themePreset: "citrus-pulse",
    eyebrow: "PODCAST HIGHLIGHT",
    headline: "WHY 90% OF AI PROJECTS FAIL",
    subline: "The 3-step framework nobody talks about",
  }}
/>
```

Export the cover PNG cleanly via Remotion CLI:
```bash
npx remotion still PrismCover out/cover.png
```

---

## 5. Social Publish Kit (`out/publish-kit.md`)

After editing each highlight clip, generate `out/publish-kit.md` so the creator
can upload immediately:

```markdown
# Publish Kit — <Clip Title>

## Hook Title Options (Pick 1)
1. <Curiosity / Contrarian Hook>
2. <Number / Stat-Driven Hook>
3. <Direct Benefit Hook>

## Post Caption (TikTok / Reels / Shorts)
<2–3 concise lines summarizing the key insight + call-to-comment question>

## Pinned Comment
<Engagement prompt to spark replies>

## Hashtags
#shorts #reels #<niche1> #<niche2> #<niche3>
```
