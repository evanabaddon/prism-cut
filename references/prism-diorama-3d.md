# Prism Diorama 3D Engine (Original, Zero-Image, Ultra Token-Efficient)

> **Design Philosophy:** Instead of copying bean-head cartoon ink styles or burning 15k–30k tokens rewriting Three.js geometry per video, **Prism Diorama** ships a reusable, original **"Luminous Paper-Cut Shadowbox & Volumetric Miniature Theater"** engine (`templates/prism-diorama/`).
>
> For every new Short, run `python scripts/scaffold_diorama.py <project>/src` once, then write ONLY a compact **~40–60 line declarative scene plan** choosing stages, lighting presets, camera rigs, and character poses!

---

## Token & Cost Efficiency Comparison

| Approach | AI Image Calls | Engine Code Written Per Video | Estimated Agent Tokens / Video |
| :--- | :--- | :--- | :--- |
| AI Image Stills + Ken Burns | 6 images (quota-limited) | ~200 lines | High + hits image rate limits |
| Custom Three.js from Scratch | 0 | 1,200–2,000+ lines | Very High (~20k+ output tokens) |
| **Prism Diorama (`scaffold_diorama.py`)** | **0 (zero quota!)** | **~45 lines declarative JSON/TS** | **Ultra-Low (~1.5k–2.5k tokens, ~90% savings!)** |

---

## Original Aesthetic Pillars (Zero Imitation)

1. **Sculpted Paper-Porcelain Miniature Figures (`DioramaFigure`)** — Tactile matte faceted cloaks, glowing woven scarves, calm minimalist porcelain heads, grounded contact shadows, and breathing/posture choreography (`quiet-stand`, `seated-slump`, `laugh-chat`, `look-window`, `reach-warmth`, `listen-close`).
2. **Custom GLSL Volumetric Lighting & Sky Dome (`DioramaAtmosphere`)** — Zero external post-processing npm dependencies! Smooth vertical sky-to-horizon gradients, additive glowing sun/moon halos, and feathered **Volumetric God-Ray Light Shafts** that render deterministically in headless Chromium with zero WebGL race conditions.
3. **5 Cinema Lighting Presets (`lighting`)**:
   - `midnight-rain` — Deep indigo night sky, cool cyan rim light, warm amber window/lamp accent.
   - `amber-cafe` — Honey pendant glow, rich espresso shadows, soft warm background bokeh.
   - `storm-indigo` — High-contrast cobalt mist & cool rim tension (ideal for `[twist]` / `[reality]`).
   - `golden-dawn` — Backlit peach-gold horizon sun with **violet-blue shadow fill** (never muddy brown!) for `[punchline]`.
   - `studio-paper` — Clean architectural skylight with crisp shadows (ideal for business, news, or policy explainers).
4. **5 Reusable Architectural Miniature Stages (`stage`)**:
   - `rainy-window` — Dark room with glowing rainy window mullions, diagonal light shaft, warm desk lamp & coffee mug.
   - `warm-cafe` — Round wooden table, 3 coffee cups, 3 pendant lamps with golden cones, warm window bokeh.
   - `glass-office` — Minimalist architectural pillars, glowing late-night laptop desk.
   - `quiet-balcony` — Overlook railing facing distant miniature city towers with tiny lit windows.
   - `dawn-horizon` — Layered paper-craft terraced hills, wooden bench, rising sun halo & twin god rays.
5. **5 Smooth Damped Camera Rigs (`camera`)**:
   - `wide-diorama`, `medium-hero`, `two-shot`, `over-shoulder`, `slow-orbit-rise`.

---

## Fast 3-Step Workflow (Under 2,500 Tokens Per New Short)

1. **Audio & Storyboard**:
   ```bash
   python scripts/generate_tts.py script.txt --voice id-ID-ArdiNeural --rate -6 --generate-ambient-bgm --out-dir public/audio
   # Or bring your own recorded VO:
   python scripts/generate_tts.py script.txt --vo-file my-voice.wav --generate-ambient-bgm --out-dir public/audio
   ```
2. **Install Reusable Engine (1 command, 0 tokens)**:
   ```bash
   python scripts/scaffold_diorama.py remotion-project/src
   ```
3. **Write ONLY a compact ~45-line `dioramaPlan.ts`** mapping each beat from `storyboard.json` to `{ stage, lighting, camera, weather, characters }` and pass it to `<PrismDioramaStory {...plan} />` and `<PrismDioramaCover ... />`.
4. **Render with ANGLE WebGL**:
   ```bash
   npx remotion render src/index.ts MyDioramaShort out/video.mp4 --public-dir public --gl=angle --concurrency=4
   npx remotion still src/index.ts MyDioramaCover out/cover.png --public-dir public --gl=angle
   ```
