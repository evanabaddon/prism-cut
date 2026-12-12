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

## Original Aesthetic Pillars — Prism Diorama 2.0 (Zero Imitation)

1. **Painterly Editorial Cutout Characters (`DioramaFigure`)** — Inspired by narrative indie games (*Florence / Gris*) and handcrafted lit paper-theater illustrations (**zero bean-head, zero stick-figure, zero thick cartoon black ink!**). High-DPI `CanvasTexture` illustrations with tailored layered trench coats, woven scarf folds, hair strands, subtle tinted contours, **directional crescent face/coat shading synced to the active 3D sun**, head-to-collar cast shadow, rim light, ground bounce glow, **strictly grounded feet locked at `y=0`**, hierarchical breathing/head-tilt/blink/arm articulation, plus an **invisible 3D shadow proxy (`castShadow`)** casting real soft shadows onto the floor!
2. **Procedural Hand-Painted Canvas2D Textures (`DioramaTextures.ts`)** — Zero external texture files! Deterministic procedural wood planks, gouache plaster walls, mortar brick, mottled stone gravel, and patterned café tiles.
3. **70–110+ Layered 3D Props Per Stage (`DioramaStages.tsx`)** — Anti empty-space design across Foreground, Midground, and Background:
   - `rainy-window` (~85 props) — Hardwood planks, woven rug, rainy window + distant city bokeh, draped curtains, bookshelf packed with 27 colorful books, framed art, desk + banker's lamp + notebook + mug, potted plants, diagonal volumetric light shaft.
   - `warm-cafe` (~90 props) — Patterned tiles, brick accent wall, timber ceiling rafters, espresso bar + machine + menu board, 11 catenary Edison string bulbs, round wood table + cups + chairs, 3 pendant lamps with volumetric cones, corner plants.
   - `glass-office` (~65 props) — Curtain-wall mullions, distant lit skyscraper skyline, executive wood desk + glowing monitor + stacked binders + mug, lush plants.
   - `quiet-balcony` (~100 props) — Tiled balcony, iron railing with 17 balusters, planters, warm lantern post, 16-building layered city skyline with 64 lit warm/cool apartment windows + rooftop antennas.
   - `dawn-horizon` (~110 props) — Painted earthy overlook terrace, 34 tactile 3D pebbles, 24 grass tufts, 18 layered silhouette pines, multi-tiered violet-plum mountain ridges, timber bench, warm trail lantern post, drifting 3D clouds & twin golden-hour god rays!
4. **Physically Motivated Cinema Lighting (`DioramaAtmosphere.tsx`)** — Locked sun/key `directionalLight` with real **`PCFSoftShadowMap`** (`shadow-bias = -0.0008`), **`HemisphereLight`** natural sky-to-ground bounce, **3D drifting sculpted clouds**, **`ACESFilmicToneMapping`**, and **`logarithmicDepthBuffer: true`** across 5 presets (`midnight-rain`, `amber-cafe`, `storm-indigo`, `golden-dawn`, `studio-paper`).
5. **5 Smooth Low-Angle Cinematic Glide Rigs (`camera`)**:
   - `wide-diorama`, `medium-hero`, `two-shot`, `over-shoulder`, `slow-orbit-rise` with continuous glide + subtle Dutch tilt.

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
