# Prism Casefile 2.5 — Dynamic 2.5D & Cinematic Documentary Engine (9:16 Shorts + 16:9 YouTube Long)

> **Design Philosophy:** Turn investigative, mystery, folklore, true-crime, or historical scripts into **visually diverse, non-monotonous documentary videos** — supporting **BOTH `9:16` Shorts/Reels AND `16:9` YouTube Long (`1920×1080` / `1280×720`)** with **YouTube B-roll weaving (`fetch_broll.py`)**, **chapter title cards**, **16:9 YouTube thumbnails**, **auto `00:00` YouTube chapters**, **zero AI image bloat**, and **~90% fewer tokens per video**.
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
   - Content rule: `evidence-board` needs story `cards` and `archive-frontpage` needs `heroImageSrc`; without them the cover falls back to `fullbleed-poster` (the engine never invents evidence labels or empty photo frames). Scene lists (`cards`, `lines`, `pins`, `entries`, `photos`) must not be empty: `validate_plan.py` rejects them.
3. **Vary Opening & Mid-Story Scene Grammar (Pick from 9 Scene Types!)**:
   - Never open every video with `photo-dossier` -> `evidence-board` -> `timeline-log` -> `redacted-doc`! Mix `fullbleed-cinema`, `photo-collage`, `quote-manuscript`, and `split-compare` so every episode has its own documentary pacing.

---

## 2. All 11 Built-In Documentary Scene Types (`templates/prism-casefile/`, Auto-Responsive 9:16 & 16:9!)

| Scene `kind` | Visual Composition | Best Narrative Beat |
| :--- | :--- | :--- |
| `chapter-title` | Documentary chapter interstitial (`BAB I`, expanding hairlines, giant serif title, blurred backdrop photo). | YouTube Long chapter openers & epic multi-act Shorts |
| `video-broll` | Muted YouTube or local B-roll video (`<OffthreadVideo muted>`, prepared via `scripts/fetch_broll.py`) with era color grade, `fullbleed` or `framed-archive`, lower-left title & subtle ethical `sourceCredit`. | Weaving user-supplied YouTube footage underneath your VO |
| `fullbleed-cinema` | Full-screen local photograph with directional Ken Burns (`zoom-in`, `zoom-out`, `pan-left`, `pan-right`), floating dust motes, and clean editorial title (lower-left in 16:9, upper-middle in 9:16). | Dramatic hooks, atmospheric establishing shots, rituals/locations |
| `photo-collage` | Dynamic 2–4 local photo archival clipping gallery popping in sequentially with active focus spotlight (staggered in 9:16, horizontal row in 16:9). | Folders with multiple real photos (`keris-pusaka`, evidence collections) |
| `split-compare` | Dramatic 2-panel comparison (**Left vs Right** in 16:9, **Top vs Bottom** in 9:16) with glowing `VS` divider badge. | **Mitos vs Fakta**, Theory A vs B, Then vs Now |
| `quote-manuscript` | Netflix-style monumental serif quote / key cultural term over softly blurred backdrop photo & accent hairlines. | Breathing room, cultural philosophy, haunting witness quotes |
| `photo-dossier` | Tilted archival Polaroid + editorial note (**Photo Left / Text Right** in 16:9, vertical frame in 9:16) with Ken Burns zoom & optional stamp slam. | Archival reveals, UNESCO/official milestones, closing punches |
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
   - Before rendering, run `python "<SKILL_DIR>/scripts/validate_plan.py" "src/data/plan.json" --public-dir "public"` and fix every reported JSON path.
   - After rendering, run `python "<SKILL_DIR>/scripts/verify_render.py" "out/video.mp4" --contact-sheet "out/qa-contact-sheet.png"`.

---

## 4. YouTube Long 16:9 Workflow (Script `.md` + VO + YouTube B-Roll Links!)

When the user provides a long-form folder (`script.md` + `vo.wav` + optional local photos + a list of YouTube URLs to weave as B-roll):
1. **Fetch Only the Needed B-Roll Sections (Muted 30fps CFR `1920×1080`)**:
   ```bash
   # Single clip or batch --manifest broll-links.json:
   python "<SKILL_DIR>/scripts/fetch_broll.py" --url "https://youtu.be/..." --section "00:01:12-00:01:24" --name broll-01 --size 1920x1080 --out-dir "public/broll"
   ```
   - Automatically strips audio (`-an`), normalizes to `30fps CFR` + `PTS=0` (zero `<OffthreadVideo>` drift), and logs ethical `sourceCredit` into `public/broll/broll-manifest.json`.
2. **Compose at `1920×1080` (or `1280×720`)**:
   - `<PrismCasefileStory />` automatically detects `width > height` and switches all 11 scenes + 8-word cinema subtitles to native 16:9 widescreen!
   - Render the YouTube Thumbnail at `1280×720` using `<PrismCasefileCover />` (`fullbleed-poster` puts high-CTR headline on left + hero image on right!).
3. **Export YouTube `00:00` Chapters & Optional Chunked Long Render**:
   ```bash
   python "<SKILL_DIR>/scripts/export_chapters.py" --scenes "src/data/chapters.json" --fps 30 --out "ready-to-upload/chapters.txt"
   # For 10–20 min videos, render chapter-by-chapter (--frames=0-3599, etc.) and stitch losslessly in <1s:
   python "<SKILL_DIR>/scripts/export_chapters.py" --concat "out/part-01.mp4" "out/part-02.mp4" --out "ready-to-upload/final-long.mp4"
   ```
4. **Long-Form Token Discipline (Keep 5–15 Min Videos Under ~3k Output Tokens!)**:
   - **NEVER paste or read full `vo-captions.json`** (thousands of words!) into LLM context — import it directly in TS (`import captions from "./data/vo-captions.json"`). When finding scene timestamps from Whisper output, print ONLY 1 compact summary line per paragraph/chapter (`start–end | first 8 words`).
   - **Never rewrite engine components** (`scaffold_casefile.py` = 0 tokens) and **batch all YouTube B-roll links via `fetch_broll.py --manifest broll-links.json`** in ONE command.
   - Hold rich animated scenes (`video-broll`, `photo-collage`, `split-compare`, `redacted-doc`, `timeline-log`) for **15–30s each** so an 8-minute YouTube Long needs only ~18–25 declarative scenes (~140 lines of TS total, zero AI images, 1 contact-sheet QA read via `verify_render.py`).

---

## 5. Human-Craft Guardrails (No AI-Slop Labels)

- Every `docRef`, `caseDateline`, `eyebrow`, `tag`, and `stamp` MUST come from the **actual story** (e.g., `"PUSAKA • TRADISI JAWA"`, `"UNESCO 2008"`, `"14 NOV 1998"`).
- **NEVER** print internal labels like `HOOK`, `TWIST`, `CASEFILE ENGINE`, `2.5D TEMPLATE`, or `AI GENERATED` on videos or covers.
