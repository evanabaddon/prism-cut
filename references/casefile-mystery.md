# Prism Casefile — 2.5D Mystery, True-Crime & Documentary Investigation Engine

> **Design Philosophy:** Turn investigative, mystery, unsolved-case, history, or geopolitical scripts into atmospheric **2.5D documentary Shorts/Reels** (*Lemmino / Fern / Dark Docs* inspired, original visual grammar) with **zero AI image generation, zero WebGL overhead, and ~90% fewer tokens per video**.
>
> Run `python scripts/scaffold_casefile.py <project>/src` once, then write ONLY a compact **~45-line declarative `casefilePlan.ts`**!

---

## 5 Built-In 2.5D Documentary Scene Types (`templates/prism-casefile/`)

| Scene `kind` | Visual Composition | Best Narrative Beat |
| :--- | :--- | :--- |
| `photo-dossier` | Large tilted 2.5D archival Polaroid / news clipping frame with masking tape, smooth inner Ken Burns zoom, documentary label tab, bold editorial caption, and optional translucent ink stamp slam. | `[hook]`, `[intrigue]`, real archival photos or folklore illustrations |
| `evidence-board` | Dark cork/slate pinboard, tilted archival cards (supports local `imageSrc` OR 8 crisp forensic SVG glyphs: `fingerprint`, `document`, `person`, `building`, `signal`, `location`, `clock`, `vault`), masking tape, pushpins, and **animated SVG red yarn strings** with natural gravity droop + 2.5D camera glide. | `[intrigue]`, `[hook]`, connecting suspects/clues |
| `redacted-doc` | Aged cream archival dossier sheet with folder tab, typewriter typography, black censor ink bars (`██████`) that **slide open (`mode: "unredact"`)** or swipe with glowing amber highlighter (`mode: "highlight"`), plus an optional crimson ink **stamp slam** (`"TERTUTUP"`, `"HILANG"`, etc.) with micro-shake. | `[twist]`, leaked files, hidden facts, declassified records |
| `radar-map` | Nocturnal tactical topographic grid with rotating radar sweep beam, pulsing crimson/amber target pins, coordinate HUD readout, animated dashed route line, and distance/time badge. | `[relate]`, `[reality]`, last-seen locations, flight/route mysteries |
| `timeline-log` | Angled 2.5D vertical chronology spine with sequential spring-illuminated timestamp cards and highlighted crimson turning-point node (`critical: true`). | `[reality]`, `[punchline]`, night-of-incident minute-by-minute reconstruction |

---

## Fast 4-Step Workflow

1. **Generate Voiceover (or Bring Your Own VO) + Auto-Ducked `tense-pulse` BGM**:
   ```bash
   python "<SKILL_DIR>/scripts/generate_tts.py" "script.txt" \
     --voice id-ID-ArdiNeural --rate -7 --fps 30 \
     --generate-ambient-bgm --bgm-mood tense-pulse --duck-bgm \
     --out-dir "public/audio"
   ```
2. **Generate Offline Investigation SFX (`boom.wav`, `shutter.wav`, `typewriter.wav`)**:
   ```bash
   python "<SKILL_DIR>/scripts/generate_sfx.py" --out-dir "public/sfx"
   ```
3. **Install Reusable 2.5D Engine (1 command, 0 tokens)**:
   ```bash
   python "<SKILL_DIR>/scripts/scaffold_casefile.py" "remotion-project/src"
   ```
4. **Author a Compact `casefilePlan.ts` & Render + Automated QA**:
   - Pass your plan to `<PrismCasefileStory {...plan} />` and `<PrismCasefileCover ... />`.
   - Set `sfx: "shutter"` on `evidence-board`, `sfx: "typewriter"` on `redacted-doc`, and `sfx: "boom"` on `[twist]` reveals (`enableSfx: true`).
   - Optionally initialize a dedicated channel Brand Kit with `--archetype mystery-dossier` (`scripts/init_brand.py`).
   - After rendering, run `python "<SKILL_DIR>/scripts/verify_render.py" "out/video.mp4" --contact-sheet "out/qa-contact-sheet.png"`.

---

## Human-Craft Guardrails (No AI-Slop Labels)

- Every `docRef`, `caseDateline`, `tag`, and `stamp` MUST come from the **actual story** (e.g., `"14 NOV 1998"`, `"02:14 WIB"`, `"BERKAS #47"`, `"TERTUTUP"`).
- **NEVER** print internal labels like `HOOK`, `TWIST`, `CASEFILE ENGINE`, `2.5D TEMPLATE`, or `AI GENERATED` on videos or covers.
- If the user provides real archival photos/news clippings anywhere inside the topic folder (either **flat in the same folder** alongside `.md` and `vo.wav`, or inside a `media/` subfolder — **never ask the user to reorganize their input folder!**), automatically copy all `.jpg`/`.png`/`.webp` assets into `prism-clips/<slug>/remotion-project/public/evidence/` and wire them via `imageSrc: "evidence/<filename>"` into `photo-dossier`, `evidence-board`, and `PrismCasefileCover` with vintage high-contrast documentary grading.
