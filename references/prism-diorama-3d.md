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

## Original Aesthetic Pillars — Prism Diorama 3.1 (10 Stages, 8 Camera Rigs, Auto-Split & Optional `cinematicDof`)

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
5. **8 Camera Rigs + Auto-Split Long Beats + Optional `cinematicDof` Bokeh (`PrismDioramaEngine.tsx`)**:
   - **8 Camera Rigs**: `wide-diorama`, `medium-hero`, `two-shot`, `over-shoulder`, `slow-orbit-rise`, **`closeup-emotion`** (intimate face/expression beat), **`dolly-push-in`** (dramatic straight push), **`crane-reveal`** (high establishing glide down to eye level).
   - **`autoSplitLongBeats` *(default: `true`)***: Any beat longer than `8.0s` (`>240 frames`) is automatically split into 2 complementary camera angles with a crisp 3-frame cinema cut while preserving exact `startFrame`/`durationInFrames` sum (zero A/V drift!).
   - **`cinematicDof` *(optional, default: `false`)***: Zero-dependency optical shallow depth-of-field (no `@react-three/postprocessing` bloat or React 19 peer conflicts!). Enable globally on `DioramaVideoPlan` (`cinematicDof: true`), per scene, or on `PrismDioramaCover` to add soft GLSL aperture bokeh orbs + radially masked peripheral lens blur that keeps the hero's face & eyes 100% tack-sharp on intimate shots while keeping wide architectural shots crisp.
6. **Anti-Clone Episode Visual Diversity Rule**:
   - **Never copy the previous video's stage sequence or cover stage!** Match each beat's metaphor directly to one of the 10 stages, vary `outfit`/`hairStyle`/`accessory` per episode, and ensure consecutive episodes use **different cover stages & lighting presets**.

---

## Fast 3-Step Workflow (Under 2,500 Tokens Per New Short)

1. **Audio, Storyboard & Auto-Ducked Multi-Mood BGM**:
   ```bash
   python scripts/generate_tts.py script.txt --voice id-ID-ArdiNeural --rate -6 --generate-ambient-bgm --bgm-mood warm-piano --duck-bgm --out-dir public/audio
   # Or bring your own recorded VO (moods: warm-piano | tense-pulse | hopeful-dawn | documentary-minimal):
   python scripts/generate_tts.py script.txt --vo-file my-voice.wav --generate-ambient-bgm --bgm-mood hopeful-dawn --duck-bgm --out-dir public/audio
   ```
2. **Install Reusable Engine (1 command, 0 tokens)**:
   ```bash
   python scripts/scaffold_diorama.py remotion-project/src
   ```
3. **Write ONLY a compact ~45-line `dioramaPlan.ts`** mapping each beat from `storyboard.json` to `{ stage, lighting, camera, weather, characters }` (optionally setting `cinematicDof: true` for shallow optical bokeh) and pass it to `<PrismDioramaStory {...plan} />` and `<PrismDioramaCover ... />`.
   Then validate it: `python "<SKILL_DIR>/scripts/validate_plan.py" "src/data/plan.json" --public-dir "public"` (exit 1 = fix the reported JSON paths first).
4. **Render with ANGLE WebGL & Verify in 1 Pass (0-Token QA + 3×2 Contact Sheet)**:
   ```bash
   npx remotion render src/index.ts MyDioramaShort out/video.mp4 --public-dir public --gl=angle --concurrency=4
   npx remotion still src/index.ts MyDioramaCover out/cover.png --public-dir public --gl=angle
   python scripts/verify_render.py out/video.mp4 --contact-sheet out/qa-contact-sheet.png
   ```
