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

## Original Aesthetic Pillars — Prism Diorama 3.0 (10 Stages, Multi-Outfit, Anti-Repetitive)

1. **Painterly Editorial Cutout Characters (`DioramaFigure`)** — Inspired by narrative indie games (*Florence / Gris*) and handcrafted lit paper-theater illustrations (**zero bean-head, zero stick-figure, zero thick cartoon black ink!**). High-DPI `CanvasTexture` illustrations with **5 distinct outfits** (`trench-coat`, `hoodie`, `cardigan`, `blazer`, `sweater`), **5 hair styles** (`parted`, `bob`, `wavy`, `short-crop`, `ponytail`), and **4 accessories** (`scarf`, `glasses`, `backpack`, `none`) so characters vary naturally across episodes! Includes directional crescent shading, rim light, ground bounce glow, locked grounded feet (`y=0`), hierarchical breathing/blink, and an invisible 3D shadow proxy (`castShadow`).
2. **Procedural Hand-Painted Canvas2D Textures (`DioramaTextures.ts`)** — Zero external texture files! Deterministic wood planks, gouache plaster walls, mortar brick, mottled stone gravel, and patterned tiles.
3. **10 Reusable Architectural Miniature Stages (70–110+ Props Each — `DioramaStages.tsx`)**:
   - `rainy-window` · `warm-cafe` · `glass-office` · `quiet-balcony` · `dawn-horizon`
   - `starting-track` *(staggered white START lines, 4 lanes, starting blocks, stadium floodlight beams)*
   - `suburban-street` *(4 illuminated houses with chimneys/windows, parked car silhouette, streetlamps, sidewalk)*
   - `night-station` *(concrete train platform, yellow safety stripe, vintage glowing clock, steel rails & canopy)*
   - `river-bridge` *(stone pedestrian bridge, arched suspension struts, warm lamps, shimmering river reflections)*
   - `rooftop-stars` *(concrete rooftop terrace, overhead Edison string lights, camping lantern, 42 stars)*
4. **7 Physically Motivated Cinema Lighting Presets (`DioramaAtmosphere.tsx`)**:
   - `midnight-rain` · `amber-cafe` · `storm-indigo` · `golden-dawn` · `studio-paper` · `twilight-rose` · `moonlit-teal`
   - Locked sun/key `directionalLight` with real **`PCFSoftShadowMap`**, **`HemisphereLight`** bounce, **3D drifting clouds**, and **`ACESFilmicToneMapping`**.
5. **Anti-Clone Episode Visual Diversity Rule**:
   - **Never copy the previous video's stage sequence or cover stage!** Match each beat's metaphor directly to one of the 10 stages, vary `outfit`/`hairStyle`/`accessory` per episode, and ensure consecutive episodes use **different cover stages & lighting presets**.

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
