# Prism Casefile 2.0 — Dynamic 2.5D & Cinematic Mystery / Investigation Engine

> **Design Philosophy:** Turn investigative, mystery, folklore, true-crime, or historical scripts into **visually diverse, non-monotonous documentary Shorts/Reels** (*Lemmino / Fern / Netflix Documentary* inspired, original grammar) with **zero AI image bloat, zero WebGL overhead, and ~90% fewer tokens per video**.
>
> Run `python scripts/scaffold_casefile.py <project>/src` once, then write ONLY a compact **~60-line declarative `casefilePlan.ts`** choosing a fresh `visualStyle`, `coverStyle`, and scene rhythm!

---

## 1. Anti-Monotone Episode Rotation Rule (CRITICAL!)

**NEVER make two consecutive episodes look identical!** Before authoring a new `casefilePlan.ts`, check the previous episode in `prism-clips/*/` and **rotate all three layers**:
1. **Rotate `visualStyle` (4 Era / Mood Presets — `CasefileThemes.ts`)**:
   - `noir-crime` — Deep obsidian + tactical grid + crimson `#DC2626` / amber + bold pill captions *(modern crime, unsolved disappearances, leaks)*
   - `keraton-manuscript` — Dark teak `#0F0A07` + antique gold `#F5C451` / bronze `#B45309` + luxury serif **`gold-glow`** captions *(folklore, Nusantara heritage, keraton history, ancient legends)*
   - `cold-archive` — Deep steel blue `#060C14` + icy cyan `#38BDF8` + **`cyan-underline`** captions *(maritime mysteries, cold-war archives, aviation, science)*
   - `sepia-folklore` — Dark sepia `#120E0A` + aged newsprint + terracotta `#C2410C` + **`ink-ribbon`** captions *(1950s–1990s archival news, village legends, historical accounts)*
2. **Rotate `coverStyle` (3 Distinct Thumbnail Layouts — `PrismCasefileCover`)**:
   - `evidence-board` — 3-card red-string corkboard with pushpins
   - `fullbleed-poster` — Netflix-style full-bleed cinema hero photograph + centered serif monument title
   - `archive-frontpage` — Classic aged newspaper/manuscript front page with masthead rule & framed hero photo
3. **Vary Opening & Mid-Story Scene Grammar (Pick from 9 Scene Types!)**:
   - Never open every video with `photo-dossier` -> `evidence-board` -> `timeline-log` -> `redacted-doc`! Mix `fullbleed-cinema`, `photo-collage`, `quote-manuscript`, and `split-compare` so every episode has its own documentary pacing.

---

## 2. All 9 Built-In Documentary Scene Types (`templates/prism-casefile/`)

| Scene `kind` | Visual Composition | Best Narrative Beat |
| :--- | :--- | :--- |
| `fullbleed-cinema` | Full-screen 9:16 local photograph with directional Ken Burns (`zoom-in`, `zoom-out`, `pan-left`, `pan-right`), floating dust motes, and clean upper-middle documentary title. | Dramatic hooks, atmospheric establishing shots, rituals/locations |
| `photo-collage` | Dynamic 2–4 local photo archival clipping gallery popping in sequentially with active focus spotlight & inner zoom. | Folders with multiple real photos (`keris-pusaka`, evidence collections) |
| `split-compare` | Dramatic 2-panel top/bottom comparison (`top` vs `bottom`, optional photo backdrops, glowing `VS` divider badge). | **Mitos vs Fakta**, Theory A vs B, Then vs Now |
| `quote-manuscript` | Netflix-style monumental serif quote / key cultural term over softly blurred backdrop photo & accent hairlines. | Breathing room, cultural philosophy, haunting witness quotes |
| `photo-dossier` | Large tilted 2.5D archival Polaroid / news clipping frame with masking tape, Ken Burns zoom, documentary tab, and optional translucent ink stamp slam. | Archival reveals, UNESCO/official milestones, closing punches |
| `evidence-board` | Dark pinboard, tilted archival cards (local `imageSrc` OR 8 forensic SVG glyphs), pushpins, and animated curved red/accent yarn strings + 2.5D camera glide. | Connecting clues, suspects, or multi-factor beliefs |
| `redacted-doc` | Aged dossier sheet with folder tab, censor ink bars (`██████`) sliding open (`unredact`) or highlighter sweep (`highlight`), plus ink stamp slam with micro-shake. | Declassified files, hidden facts, myth-vs-fact clarification |
| `radar-map` | Nocturnal tactical topographic grid with rotating radar sweep, pulsing coordinate pins, animated dashed route, and distance/era callout. | Geographic origins, flight paths, historical spread across regions |
| `timeline-log` | Angled 2.5D vertical chronology spine with sequential spring-illuminated timestamp cards and glowing critical node. | Night-of-incident timelines, multi-step rituals, chronological arcs |

---

## 3. Fast 4-Step Workflow & Flat Local-Image Ingest

1. **Flat Topic Folder Support (Zero Manual Reorganizing)**:
   - If the user provides real archival photos/news clippings anywhere inside the topic folder (either **flat in the same folder** alongside `.md` and `vo.wav`, or inside a `media/` subfolder — **never ask the user to reorganize their input folder!**), automatically copy all `.jpg`/`.png`/`.webp` assets into `prism-clips/<slug>/remotion-project/public/evidence/` and wire them via `imageSrc: "evidence/<filename>"` into `fullbleed-cinema`, `photo-collage`, `split-compare`, `photo-dossier`, `evidence-board`, `quote-manuscript`, and `PrismCasefileCover`.
2. **Audio, Auto-Ducked BGM & Investigation SFX**:
   ```bash
   # Edge TTS OR Bring-Your-Own-VO (--vo-file) + auto-ducked tense-pulse BGM:
   python "<SKILL_DIR>/scripts/generate_tts.py" "script.txt" --voice id-ID-ArdiNeural --rate -7 --fps 30 --generate-ambient-bgm --bgm-mood tense-pulse --duck-bgm --out-dir "public/audio"
   # Or auto-duck BGM directly against a normalized narration.wav:
   python "<SKILL_DIR>/scripts/mix_bgm.py" --voice "public/audio/narration.wav" --mood tense-pulse --out "public/audio/ambient-pad.wav"
   # Synthesize 8 offline SFX (includes boom.wav, shutter.wav, typewriter.wav, whoosh.wav):
   python "<SKILL_DIR>/scripts/generate_sfx.py" --out-dir "public/sfx"
   ```
3. **Install Reusable Engine (1 command, 0 tokens)**:
   ```bash
   python "<SKILL_DIR>/scripts/scaffold_casefile.py" "remotion-project/src"
   ```
4. **Author Compact `casefilePlan.ts`, Render & Automated QA**:
   - Set a fresh `visualStyle` + `coverStyle` distinct from the previous episode, pass to `<PrismCasefileStory {...plan} />` and `<PrismCasefileCover {...cover} />`.
   - After rendering, run `python "<SKILL_DIR>/scripts/verify_render.py" "out/video.mp4" --contact-sheet "out/qa-contact-sheet.png"`.

---

## 4. Human-Craft Guardrails (No AI-Slop Labels)

- Every `docRef`, `caseDateline`, `eyebrow`, `tag`, and `stamp` MUST come from the **actual story** (e.g., `"PUSAKA • TRADISI JAWA"`, `"UNESCO 2008"`, `"14 NOV 1998"`).
- **NEVER** print internal labels like `HOOK`, `TWIST`, `CASEFILE ENGINE`, `2.5D TEMPLATE`, or `AI GENERATED` on videos or covers.
