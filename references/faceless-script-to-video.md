# Prism Cut — Workflow C: Faceless Script-to-Video (Motivational / Storytelling / Explainer)

Turn a written or emotionally tagged script directly into a cinematic **9:16
TikTok / Reels / YouTube Shorts** video **without a camera or raw talking-head
footage**—complete with neural voiceover (`-14 LUFS`), exact word-level synced
captions, moody AI cinematic scenes (or kinetic typography), Ken Burns camera
motion, soft ambient pad BGM, and subtle SFX.

---

## 1. Tagged Script Format

Write or paste scenes grouped by emotional beat tags (`[intrigue]`, `[relate]`,
`[illusion]`, `[twist]`, `[reality]`, `[punchline]`, `[cta]`, etc.):

```text
[intrigue]
Hati-hati dengan kalimat, "Aku nggak apa-apa."

[relate]
Karena ada orang yang tetap tertawa saat bersama teman-temannya...

[twist]
Padahal bisa jadi... mereka hanya tidak tahu harus bercerita kepada siapa.

[punchline]
Jadi, sesekali tanyakan kabar seseorang dengan sungguh-sungguh.
```

> **Human-Craft Guardrail:** Beat tags (`[intrigue]`, `[twist]`, `[punchline]`)
> are **director cues only**—they control pause timing, camera movement, and
> mood transitions. **NEVER speak them in TTS and NEVER print them on screen!**

---

## 2. Generate Neural Voiceover, Storyboard & Ambient Pad (`scripts/generate_tts.py`)

Requires `pip install -U edge-tts` (free, zero API keys, natural neural voices):

| Language / Vibe | Recommended `edge-tts` Voice | Suggested `--rate` / `--pitch` |
| :--- | :--- | :--- |
| Indonesian Male (Warm / Deep Motivation) | `id-ID-ArdiNeural` | `--rate -6 --pitch -2` |
| Indonesian Female (Soft / Empathetic) | `id-ID-GadisNeural` | `--rate -5 --pitch 0` |
| English Male (Cinematic Storytelling) | `en-US-AndrewNeural` | `--rate -6 --pitch -2` |
| English Female (Calm Editorial) | `en-US-AvaNeural` | `--rate -4 --pitch 0` |

Run:
```bash
# Option A: Generate neural voiceover via Edge TTS + Auto-Ducked Multi-Mood BGM
python "<SKILL_DIR>/scripts/generate_tts.py" "script.txt" \
  --voice id-ID-ArdiNeural --rate -6 --fps 30 \
  --generate-ambient-bgm --bgm-mood warm-piano --duck-bgm --out-dir "public/audio"

# Option B: Bring Your Own VO (e.g. pre-recorded mic / ElevenLabs inside your idea folder!)
python "<SKILL_DIR>/scripts/generate_tts.py" "script.txt" \
  --vo-file "ide-01/vo.mp3" --fps 30 \
  --generate-ambient-bgm --bgm-mood tense-pulse --duck-bgm --out-dir "public/audio"
```
*(In Option B, for millisecond-exact sync on custom VO, also transcribe `narration.wav` locally: `python "<SKILL_DIR>/scripts/transcribe.py" "public/audio/narration.wav" --out "src/data/captions.json"`.)*

**4 Copyright-Free Procedural BGM Moods (`--bgm-mood`) + Speech-Gated Auto-Ducking (`--duck-bgm`)**:
- `warm-piano` *(default)*: Warm felt electric piano & lush pad (`Am7 → Fmaj7 → Cmaj7 → G6`) — reflective/motivation stories.
- `tense-pulse`: Dark cinematic drone + 80 BPM low heartbeat pulse (`Dm → Bb → Gm → A7`) — suspense, plot twists, politics/news.
- `hopeful-dawn`: Uplifting shimmer pad + gentle pentatonic bell sparkles (`Cmaj9 → Gmaj7 → Am9 → Fmaj7`) — growth & breakthrough arcs.
- `documentary-minimal`: Crisp 96 BPM plucked marimba/kalimba pulse over a neutral bed — clean under fast narration or explainers.
- Adding `--duck-bgm` dips the BGM a steady `--duck-db` (default -8 dB) while each sentence is spoken and lets it rise in real pauses; gaps between words stay ducked, so the bed never pumps. The bed is leveled to `--bgm-lufs` (default -20 LUFS) and the engines play it at `bgmVolume` 1.
- Own music: `python "<SKILL_DIR>/scripts/mix_bgm.py" --voice public/audio/narration.wav --bgm track.mp3 --out public/audio/ambient-pad.wav` (silence-trimmed, crossfaded loops, same leveling and ducking).

Outputs:
- `public/audio/narration.wav` (`-14 LUFS`, gentle warm vocal compression)
- `public/audio/ambient-pad.wav` (copyright-free procedural BGM in chosen mood, optionally auto-ducked)
- `public/audio/storyboard.json` (scene frame boundaries + exact word-level `Caption[]`)
- `public/audio/subtitles.srt` (clean ready-to-upload `.srt`)

---

## 3. Choose a Visual Mode

1. **`threejs-atmospheric` *(Recommended Default — Zero Image Gen, Zero Quota, Ultra Token-Efficient!)***:
   - Procedural **Three.js 3D Emotional World** (`@remotion/three`, rendered fast with `--gl=angle`) that dynamically reacts to beat tags (`[intrigue]`, `[relate]`, `[twist]`, `[reality]`, `[punchline]`) using 3D floating crystal monoliths, orbital light rings, architectural pillars, converging luminous orbs, and 70+ deterministic 3D dust particles.
   - **Zero AI image calls, zero 429 quota limits, infinitely reusable across batch idea/VO folders** — ideal for scaling 10–100 faceless motivational, psychology, finance, or philosophy Shorts!
2. **`cinematic-stills` *(Optional — Photo-Real Film Look)***:
   - Generate 1 cohesive 9:16 moody still per beat (`public/scenes/scene-01.jpg`..`scene-0N.jpg`) and animate with Ken Burns motion + `0.6s` crossfades. *(Uses image generation quota — best reserved for flagship hero posts.)*
3. **`kinetic-editorial` *(Fastest 2D Fallback)***:
   - Deep dark studio gradient + CSS drifting light motes + refined editorial typography (zero WebGL, zero images).
4. **`local-broll`**:
   - Drop user-owned B-roll MP4 clips into `public/scenes/` and sync each clip to a storyboard beat.

---

## 4. Composition & Audio Mix Guidelines

- **Narration (`narration.wav`)**: `volume={1.0}` (already normalized to `-14 LUFS`).
- **Ambient Pad (`ambient-pad.wav`)**: `volume={0.14}` to `0.18` (gentle emotional bed that never competes with the narrator's voice).
- **Subtle Beat SFX**: Place soft `whoosh.wav` (`volume={0.14}`) ONLY on the major emotional turn (e.g. `[twist]`) and soft `ding.wav` (`volume={0.12}`) on `[punchline]`—do NOT spam cartoon pops on emotional/reflective stories!
- **Captions**: Editorial clean style (`fontWeight: 700/800`, crisp high-contrast white with soft warm glow on the active word, placed cleanly in the lower-middle safe zone `bottom: 360px` on 1080×1920 or `bottom: 240px` on 720×1280).
- **White-Label Branding**: Keep at most ONE subtle `@handle` watermark (if Brand Kit is configured) and clean closing stillness on the final line.
