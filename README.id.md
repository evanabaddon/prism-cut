# Prism Cut

> [English](README.md) | **Bahasa Indonesia**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Remotion 4](https://img.shields.io/badge/Remotion-4.x-0B84F3.svg)](https://remotion.dev)
[![Three.js 3D](https://img.shields.io/badge/Three.js-3D%20Motion%20Pack-111827.svg)](references/threejs-3d-pack.md)
[![FFmpeg](https://img.shields.io/badge/FFmpeg-Auto--Cut%20%26%20--14%20LUFS-007808.svg)](https://ffmpeg.org)
[![Multi-Agent Skill](https://img.shields.io/badge/Agents-Antigravity%20%7C%20Claude%20Code%20%7C%20Cursor%20%7C%20Codex-7C3AED.svg)](#cara-instalasi)

**Skill editing video hybrid multi-tema & clipper podcast viral lokal** untuk AI coding agent yang dibangun di atas **Remotion 4** dan **FFmpeg**.

Tiga alur kerja lengkap dalam satu skill ringan:
1. **Direct Short-Form Editor**: Ubah rekaman *talking-head* mentah jadi video **9:16, 4:5, 1:1, atau 16:9** dengan **cleanup suara `-14 LUFS`**, **potong jeda diam & *filler words* otomatis**, **caption dinamis & bilingual**, ***Text Behind Subject***, **efek 3D `Hybrid3DStage`**, **B-roll *split-screen***, dan **SFX offline**.
2. **Long-Form / Podcast Viral Clipper** *(ala OpusClip/AutoClip, tanpa Redis/server/API key tambahan)*: Tempel **link YouTube/podcast** atau video 16:9 panjang → tarik subtitle cepat → **AI Viral Highlight Scoring (`0–100`)** → download HD khusus segmen terbaik → **smart `16:9 → 9:16` face-track crop / 2-speaker podcast split** → poles Remotion 4 → **auto cover thumbnail + publish kit**.
3. **Faceless Script-to-Video Studio *(Engine 3D Orisinal `Prism Diorama 3.1` — 10 Panggung, 8 Camera Rig, Auto-Split, Opsi `cinematicDof` Bokeh, 0 Gambar AI, Hemat Token ~90%!)***: Tempel skrip polos atau bertag emosi (`[intrigue]`, `[relate]`, `[twist]`, `[punchline]`) — atau pakai rekaman VO kamu sendiri (`--vo-file`) — → **voiceover AI neural gratis (`edge-tts`, `-14 LUFS`) + storyboard sinkron per kata + 4 mood BGM prosedural dengan auto-ducking berbasis ucapan (`generate_tts.py`)** → **engine 3D reusable `Prism Diorama 3.1` (`scaffold_diorama.py`)** dengan 10 panggung miniatur arsitektur, tekstur lukisan prosedural (`DioramaTextures.ts`), bayangan nyata **`PCFSoftShadowMap` + `ACESFilmicToneMapping` + awan 3D bergerak**, **8 camera rig sinematik**, **`autoSplitLongBeats` (>8 dtk)**, opsi **`cinematicDof`** optical bokeh ringan, dan karakter ilustrasi *painterly* orisinal — cukup tulis ~45 baris *scene plan* per video → **QA otomatis 0-token + contact sheet 3×2 (`verify_render.py`)**!

---

## Galeri Demo (Live Showcase)

Keenam tema warna bawaan dan keempat template layout di bawah ini dirender langsung menggunakan **Remotion 4** dengan token tema `prism-cut`, template layout, dan SFX offline (`scripts/generate_sfx.py`).

| `citrus-pulse` + `clean-modern` | `emerald-bounce` + `pop-kinetic` | `cobalt-spark` + `split-broll` |
| :---: | :---: | :---: |
| ![Preview Citrus Clean](assets/previews/citrus-clean.gif) | ![Preview Emerald Kinetic](assets/previews/emerald-kinetic.gif) | ![Preview Cobalt B-Roll](assets/previews/cobalt-broll.gif) |
| [Tonton MP4 + SFX](assets/samples/citrus-clean.mp4) | [Tonton MP4 + SFX](assets/samples/emerald-kinetic.mp4) | [Tonton MP4 + SFX](assets/samples/cobalt-broll.mp4) |

| `crimson-noir` + `editorial-frame` | `violet-neon` + `pop-kinetic` | `monochrome-clean` + `clean-modern` |
| :---: | :---: | :---: |
| ![Preview Crimson Editorial](assets/previews/crimson-editorial.gif) | ![Preview Violet Kinetic](assets/previews/violet-kinetic.gif) | ![Preview Monochrome Clean](assets/previews/monochrome-clean.gif) |
| [Tonton MP4 + SFX](assets/samples/crimson-editorial.mp4) | [Tonton MP4 + SFX](assets/samples/violet-kinetic.mp4) | [Tonton MP4 + SFX](assets/samples/monochrome-clean.mp4) |

### 3D Podcast Motion Pack (`Hybrid3DStage` + `Three.js`) & White-Label Brand Kit

Saat kartu 3D Data muncul, video pembicara otomatis **mengecil mulus masuk ke kontainer 3D `SPEAKER CAM` melayang di bawah** di atas latar *dark dot-grid* menyala — wajah pembicara tidak pernah ketutupan!

| `Hybrid3DStage (3D Dock)` + `Three.js 3D Bar Chart` + `Brand Kit (@handle & Source Credit)` |
| :---: |
| ![Preview 3D Podcast Motion](assets/previews/3d-podcast-motion.gif) |
| [Tonton MP4 3D + SFX](assets/samples/3d-podcast-motion.mp4) |

#### 10 Varian 3D Three.js Reusable Sesuai Topik (`scaffold_3d_pack.py`)

Tidak melulu *bar chart* — pilih metafora 3D yang pas dengan isi obrolan (`donut-gauge`, `globe-pins`, `comparison-scale`, `anatomy-capsule`, `money-stack`, `brain-nodes`, `timeline-path`, `social-feed`, `bar-chart`, `phone-mockup`):

![Galeri 10 Varian 3D Three.js](assets/previews/3d-variants-gallery.png)

#### Engine Dokumenter 2.5D & Sinematik — Native 9:16 Shorts & 16:9 YouTube Long (`prism-casefile` v2.5)

Paket dokumenter anti-monoton murni Remotion 4 + SVG yang **otomatis menyesuaikan layout `9:16` Shorts maupun `16:9` YouTube Long (`1920×1080` / `1280×720`)**: **4 gaya mood/era** (`noir-crime`, `keraton-manuscript`, `cold-archive`, `sepia-folklore`), **11 mode adegan reusable** (`chapter-title`, `video-broll` untuk merangkai potongan footage YouTube tanpa suara lewat `fetch_broll.py`, `fullbleed-cinema`, `photo-collage`, `split-compare`, `quote-manuscript`, `photo-dossier`, `evidence-board`, `redacted-doc`, `radar-map`, `timeline-log`), **3 desain Cover & Thumbnail YouTube `1280×720`**, foto lokal *flat folder*, auto YouTube Chapters `00:00` (`export_chapters.py`), dan BGM `tense-pulse --duck-bgm`:

![Galeri Template 2.5D Investigasi & Misteri](assets/previews/casefile-mystery-preview.png)

![Preview YouTube Long 16:9 Dokumenter](assets/previews/youtube-long-16x9-preview.png)

---

## Kenapa Prism Cut? (Dibanding Remotion Saja & Auto-Clipper Biasa)

| Kemampuan | Hanya Skill Remotion | Auto-Clipper Biasa *(AutoClip / OpusClip)* | **Prism Cut + Remotion 4** |
| :--- | :--- | :--- | :--- |
| Infrastruktur yang dibutuhkan | Node.js | FastAPI + Redis + Celery / langganan SaaS berbayar | **Tanpa server, tanpa Redis, tanpa API key LLM tambahan** |
| Ambil URL & cari momen viral | Manual | Download video penuh + API LLM eksternal | **`fetch_media.py` (tarik subs dulu + download HD per segmen)** + agen AI langsung beri skor `0–100` |
| Smart `16:9 → 9:16` reframe | Crop manual | Face-tracking crop | **`smart_crop.py`** (OpenCV EMA face tracking + **2-speaker podcast split** otomatis + fallback FFmpeg) |
| Cleanup suara `-14 LUFS` & auto-cut | Perintah FFmpeg manual | Potong dasar saja | **`enhance_audio.py`** (`podcast`/`natural` `-14 LUFS`) + **`detect_cuts.py`** + **`process_captions.py`** (filter filler ID/EN) |
| Visual & motion graphics | Bangun dari nol tiap video | Subtitle statis FFmpeg | **6 tema + 4 template + custom hex (live Zod)**, Text Behind Subject, `CounterStat`, `ChapterBar`, B-roll split, SFX offline |
| Efek 3D Podcast & Explainer | Susun `@remotion/three` manual | Tidak tersedia | **10 Varian 3D Three.js Reusable (`scaffold_3d_pack.py`)** + `Hybrid3DStage` dock-and-expand (`donut-gauge`, `globe-pins`, `comparison-scale`, `timeline-path`, `anatomy-capsule`, `money-stack`, `social-feed`, `brain-nodes`, `bar-chart`, `phone-mockup`) |
| Faceless Script-to-Video (Tanpa Kamera) | TTS & sinkronisasi manual | Tidak tersedia | **Workflow C (`Prism Diorama` 3D Engine)** — VO neural gratis (`edge-tts`) atau **BYO-VO (`--vo-file`)**, **panggung miniatur 3D volumetrik reusable (`scaffold_diorama.py`)**, cukup ~45 baris *scene plan* (hemat ~90% token, 0 gambar AI!) |
| Branding channel / klien | Hardcode ulang tiap video | Hapus watermark harus bayar | **100% White-Label Multi-Brand DNA (`init_brand.py --archetype`)** — gaya visual, font & ritme beda tiap channel (podcast vs politik vs cerita), logo, `@handle`, badge `Source:` |
| Cover thumbnail & materi upload | Buat manual | Ambil frame mentah | **Auto `PrismCover` `<Still>` PNG** + `publish-kit.md` bermerek (judul, caption, link bio, hashtag) |

---

## Pilihan Tema Warna & Template Layout

| Preset Tema | Warna Utama | Warna Sekunder | Karakter Visual |
| :--- | :--- | :--- | :--- |
| `citrus-pulse` | `#FF6B00` | `#FFB300` | Oranye hangat segar, energik & snappy |
| `emerald-bounce` | `#10B981` | `#A3E635` | Hijau emerald/lime segar, animasi membal halus |
| `cobalt-spark` | `#2563EB` | `#38BDF8` | Biru elektrik & cyan tajam, cocok untuk SaaS & AI |
| `crimson-noir` | `#E11D48` | `#FB7185` | Kontras gelap sinematik dengan pendar merah crimson |
| `noir-dossier` | `#DC2626` | `#F59E0B` | Arsip gelap investigasi dengan kertas perkamen & sorot merah-amber |
| `violet-neon` | `#7C3AED` | `#EC4899` | Ungu & magenta neon tegas, gaya kreatif & modern |
| `monochrome-clean` | `#FFFFFF` | `#D4D4D8` | Hitam-putih minimalis bersih ala editorial iPhone/Apple |
| `custom` | Bebas hex | Bebas hex | Timpa token warna apa pun langsung lewat prompt atau Studio |

| Template | Paling Cocok Untuk |
| :--- | :--- |
| `clean-modern` | Konten *talking-head* harian dengan caption *pill highlight* & *callout card* bersih |
| `pop-kinetic` | Hook penuh energi & reels viral dengan caption outline tebal & potongan zoom dinamis |
| `split-broll` | Demo produk & storytelling dengan B-roll *split-screen* tanpa memutus suara pembicara |
| `editorial-frame` | Konten authority/edukasi elegan dengan *vignette* halus & kartu lower-third minimalis |
| `case-dossier` | Konten investigasi, misteri & kasus nyata dengan papan bukti benang merah 2.5D, dokumen tersensor, peta radar & kronologi |

---

## Prasyarat

### Wajib (Required)
- **Node.js (18+)** & `npx` (Remotion Studio & render video)
- **FFmpeg & FFprobe** di `PATH` (cleanup suara `-14 LUFS`, potong jeda diam adaptif, 2-speaker podcast split)
- **Python 3.10+** (cukup *standard library* untuk semua script utama)

### Disarankan & Opsional
- **Official Remotion Agent Skills** *(Disarankan)* — untuk scaffold project, transkripsi Whisper, preview Studio, dan render:
  ```bash
  npx skills add remotion-dev/skills
  ```
- **Untuk Klip (Workflow A/B): transkripsi** — salah satu:
  - `whisper.cpp` *(disarankan: bahasa Indonesia jauh lebih akurat, GPU via Metal/CUDA/Vulkan)*: `brew install whisper-cpp` (macOS), zip `whisper-bin` dari [rilis](https://github.com/ggml-org/whisper.cpp/releases) (Windows), atau build cmake (Linux), lalu `python scripts/fetch_whisper_model.py` sekali
  - `openai-whisper` (`pipx install openai-whisper`): cadangan CPU, model `small` secara default
- **Untuk Mode Long-Form URL Clipper** *(Opsional)*:
  - `yt-dlp` (`pip install -U yt-dlp`) — untuk mengambil subtitle & download segmen video langsung dari URL YouTube/podcast
  - `opencv-python` (`pip install "opencv-python-headless<5"`; OpenCV 5 sudah membuang Haar cascade) — mengaktifkan *face tracking* halus di `smart_crop.py` *(jika tidak dipasang, otomatis fallback ke FFmpeg center/podcast-split)*
- **Untuk Mode Faceless Script-to-Video** *(Opsional)*:
  - `edge-tts` (`pip install -U edge-tts`) — suara Microsoft Neural gratis (Indonesia, Inggris, dll.) dengan timestamp caption per kata

---

## Cara Instalasi

### CLI Universal 1 Baris
```bash
npx skills add evanabaddon/prism-cut
```

### Script Installer 1 Baris (Antigravity, Claude Code, Cursor, Codex, Project)

**Windows (PowerShell):**
```powershell
# Default: Google Antigravity (~/.gemini/config/skills/prism-cut)
irm https://raw.githubusercontent.com/evanabaddon/prism-cut/main/install.ps1 | iex
```

**macOS / Linux (Bash):**
```bash
# Default: Google Antigravity
curl -fsSL https://raw.githubusercontent.com/evanabaddon/prism-cut/main/install.sh | bash

# Pilih target Claude Code, Cursor, Codex, atau project saat ini (.agents/skills/prism-cut):
curl -fsSL https://raw.githubusercontent.com/evanabaddon/prism-cut/main/install.sh | bash -s -- --target claude
curl -fsSL https://raw.githubusercontent.com/evanabaddon/prism-cut/main/install.sh | bash -s -- --target cursor
curl -fsSL https://raw.githubusercontent.com/evanabaddon/prism-cut/main/install.sh | bash -s -- --target codex
curl -fsSL https://raw.githubusercontent.com/evanabaddon/prism-cut/main/install.sh | bash -s -- --target project
```

Installer diakhiri dengan pengecekan dependensi di bawah ini.

### Cek & Install Dependensi (`prism.py doctor`)
Jalankan dari folder yang nanti berisi `prism-clips/` (macOS, Linux, dan Windows):
```bash
python3 scripts/prism.py doctor            # apa yang sudah terpasang, apa yang kurang, dan perintah perbaikan untuk OS kamu
python3 scripts/prism.py doctor --install  # pip install yt-dlp, OpenCV<5, edge-tts dan unduh model whisper.cpp
```
`--install` memakai Python yang menjalankan `prism.py`; kalau Python itu dikunci sistem (Homebrew, Debian: PEP 668),
dibuatkan `prism-clips/_venv` dan semuanya dipasang di sana; jalankan `prism.py` dengan Python yang dicetak. FFmpeg, Node,
dan whisper.cpp dipasang lewat package manager OS: `doctor` mencetak perintah `brew` / `apt` / `winget`-nya.

---

## Panduan Produksi: URL Podcast -> Klip Siap Upload

```bash
cd ~                                   # project disimpan di ./prism-clips
python3 <SKILL_DIR>/scripts/prism.py batch episode-saya --url "<YOUTUBE_URL>" --count 3
```
1. **Shortlist (exit 3).** Transkrip episode (subtitle YouTube, atau whisper dari audio) diberi skor; pilih klipnya
   dengan menulis `prism-clips/episode-saya/highlights.json` (`startTime`, `endTime`, `suggestedHookTitle`,
   `viralReason`), lalu jalankan perintah yang sama lagi.
2. **Plan (exit 3).** Tiap klip diunduh (hanya bagiannya), di-crop ke pembicara, dibersihkan, ditranskrip, dan dibuatkan
   draf. Cek `src/data/plan.json` / `cover.json` per klip; tambahkan `"captionFixes": {"salah dengar": "ejaan benar"}`
   untuk kata yang salah di transkrip, lalu jalankan lagi (atau tambah `--accept-draft` untuk memakai draf apa adanya).
3. **Hasil.** Klip yang sudah dirender dan lolos QA ada di `prism-clips/episode-saya-0N/ready-to-upload/` (MP4, cover,
   SRT, publish kit); `prism-clips/episode-saya/index.html` menampilkan semuanya berdampingan.

- **YouTube minta "confirm you're not a bot":** coba lagi nanti, atau izinkan yt-dlp memakai sesi browser:
  `PRISM_YTDLP_COOKIES_FROM_BROWSER=chrome` (atau `firefox`, `safari`, `brave`, `edge`) di depan perintah.
- **Caption** dikoreksi dari subtitle YouTube episode kalau ada (kata salah dengar, frasa terlewat); tanpa subtitle,
  perbaiki lewat `captionFixes`.
- **QA `PASS_WITH_WARNINGS`** tetap jadi, tapi baca peringatannya: `No face in frame at …` berarti crop lepas dari
  pembicara di detik itu; buka `out/qa-contact-sheet.png`.

## Contoh Pemakaian

Cukup beri perintah natural ke agen AI kamu:

- **Faceless Script-to-Video (Default Three.js 3D Hemat Token):** *"Pakai `prism-cut` Workflow C ubah skrip motivasi ini jadi video 9:16 3D Three.js atmosferik dengan suara `id-ID-ArdiNeural` (atau file `vo.wav` saya), ambient pad BGM, dan caption editorial."*
- **Mode Clipper Podcast Viral:** *"Pakai `prism-cut` untuk `https://youtube.com/watch?v=...` — cari 3 momen paling viral, download klip #1 saja, ubah jadi 2-speaker podcast split, edit dengan tema `citrus-pulse`, dan buatkan cover PNG + publish kit."*
- **Edit Klip Talking-Head Langsung:** *"Pakai `prism-cut` untuk bersihkan `raw.mp4` ke -14 LUFS, potong jeda diam & filler words, terapkan `cobalt-spark` + `split-broll`, dan generate SFX offline."*
- **Multi-Platform + Bilingual:** *"Edit klip ini pakai `prism-cut` (`pop-kinetic`, warna custom `#FF2E93` & `#FFE600`, caption Indonesia + Inggris, hook Text Behind Subject) untuk `9:16` Shorts dan `16:9` YouTube sekaligus."*

### Menjalankan Script Bantu Secara Terpisah

```bash
# Orchestrator satu perintah: naskah (atau VO sendiri) -> MP4 Casefile/Diorama, cover, SRT, chapter & publish kit (bisa dilanjutkan)
python scripts/prism.py new kasus-saya --engine casefile --script naskah.txt --title "Jejak Terakhir di Stasiun Tugu"
python scripts/prism.py run kasus-saya   # berhenti setelah membuat draft src/data/plan.json (exit 3); isi plan-nya, lalu jalankan lagi
# Workflow A/B lewat orchestrator yang sama: video sendiri atau URL podcast -> klip yang di-reframe, dibersihkan, dipotong, diberi caption
python scripts/prism.py new podcast-ep12 --engine clip --url "<YOUTUBE_URL>" --language id
python scripts/prism.py new talk-01 --engine clip --source raw-talk.mp4 --keywords "gratis,3 langkah"
# N klip dari satu episode sekaligus: shortlist sekali, pilih N, satu project resumable per klip
python scripts/prism.py batch podcast-ep12 --url "<YOUTUBE_URL>" --count 3 --brand my-channel
# Transkripsi lokal per kata (whisper.cpp atau openai-whisper) -> Caption[] JSON Remotion + SRT
python scripts/transcribe.py public/raw-clean.mp4 --language id --out src/data/captions.json --srt out/subtitles.srt
# Caption bahasa Indonesia lebih akurat: install whisper.cpp (macOS: brew install whisper-cpp; Windows: zip rilis; Linux:
# build dengan cmake), lalu unduh model turbo sekali; prism.py otomatis memakainya dari prism-clips/_models
python scripts/fetch_whisper_model.py

# 0. Buat/kelola Brand Kit white-label per channel atau klien agensi
python scripts/init_brand.py --slug channel-saya --channel-name "Channel Saya" --handle "@channelsaya" --platform youtube --theme citrus-pulse --source-credit
python scripts/init_brand.py --list

# 1. Tarik metadata + subtitle YouTube saja (Tahap 1 penilaian momen viral)
python scripts/fetch_media.py "<YOUTUBE_URL>" --subs-only --out-dir public/source --filename episode

# 2. Download HANYA segmen highlight terbaik dalam HD (Tahap 2)
python scripts/fetch_media.py "<YOUTUBE_URL>" --section "00:14:22-00:15:14" --out-dir public --filename raw

# 3. Smart 16:9 -> 9:16 face-tracking crop atau 2-speaker podcast split
python scripts/smart_crop.py public/raw.mp4 --mode auto --out-track src/data/cropTrack.json --out-video public/raw-vertical.mp4

# 4. Cleanup suara & normalisasi ke -14 LUFS (video copy lossless)
python scripts/enhance_audio.py public/raw-vertical.mp4 --preset podcast --out public/raw-clean.mp4

# 5. Deteksi jeda diam & buat daftar segmen potongan + penanda punch-zoom
python scripts/detect_cuts.py public/raw-clean.mp4 --min-silence 0.45 --fps 30 --out src/data/cuts.json

# 6. Hapus filler words ID/EN & auto-highlight angka/keyword
python scripts/process_captions.py src/data/captions.json --lang both --keywords "AI,gratis" --out src/data/captions-enriched.json

# 6b. Exact Timeline Sync: sinkronkan subtitle + SRT pasca jump-cut & kunci frame kartu 3D tepat di kata yang diucapkan!
python scripts/sync_timeline.py src/data/captions-enriched.json --cuts src/data/cuts.json --video public/raw-clean.mp4 --fps 30 --anchor "chart1:15 kilo:4.5" --out src/data/timeline-synced.json --export-srt out/subtitles.srt

# 7. Generate 5 file SFX WAV offline bebas royalti
python scripts/generate_sfx.py --out-dir public/sfx

# 8. Faceless Script-to-Video: skrip bertag -> TTS neural (-14 LUFS) + storyboard + 4 mood BGM auto-ducking
#    (Tambahkan --vo-file path/ke/vo-saya.mp3 jika sudah punya rekaman VO sendiri!)
#    (--bgm-mood: warm-piano | tense-pulse | hopeful-dawn | documentary-minimal)
python scripts/generate_tts.py script.txt --voice id-ID-ArdiNeural --rate -6 --generate-ambient-bgm --bgm-mood warm-piano --duck-bgm --out-dir public/audio

# 8b. Bed BGM sepanjang video (4 mood atau lagu sendiri, loop tanpa celah), level pas & ducking mengikuti klip yang sudah dipotong
python scripts/mix_bgm.py --voice public/raw-clean.mp4 --timeline src/data/timeline-synced.json --bgm lagu-saya.mp3 --out public/audio/bgm-bed.wav

# 9. Link project ke shared runtime Remotion + Three.js sekali install (0 npm install, hemat disk!)
python scripts/setup_runtime.py --link prism-clips/video-saya/remotion-project

# 10. Scaffold engine reusable Prism Diorama 3.1 3D (0 token untuk dipakai ulang di setiap Short baru!)
python scripts/scaffold_diorama.py prism-clips/video-saya/remotion-project/src

# 10b. Atau scaffold engine 2.5D & YouTube Long 16:9 Casefile (11 adegan, 4 gaya era, 3 layout cover/thumbnail!)
python scripts/scaffold_casefile.py prism-clips/kasus-saya/remotion-project/src

# 10c. Fetch B-roll YouTube Long (potong segmen muted 30fps CFR 1920x1080) & Auto Chapters / Gabung Per-Bab Lossless
python scripts/fetch_broll.py --url "<YOUTUBE_URL>" --section "00:01:12-00:01:24" --name broll-01 --size 1920x1080 --out-dir public/broll
python scripts/export_chapters.py --scenes src/data/chapters.json --fps 30 --out ready-to-upload/chapters.txt

# 10d. Validasi plan JSON Casefile/Diorama sebelum render (skema, gap/overlap scene, caption, aset public/ yang hilang)
python scripts/validate_plan.py prism-clips/kasus-saya/remotion-project/src/data/plan.json --public-dir prism-clips/kasus-saya/remotion-project/public

# 11. QA otomatis pasca-render 0-token (black/frozen frame, sinkron A/V, -14 LUFS) + Contact Sheet 3x2 PNG
python scripts/verify_render.py out/video.mp4 --contact-sheet out/qa-contact-sheet.png
```

---

## Struktur Repositori

```text
prism-cut/
├── SKILL.md                                  # Alur kerja utama skill (Workflow A + B + C)
├── README.md                                 # Dokumentasi Bahasa Inggris
├── README.id.md                              # Dokumentasi Bahasa Indonesia
├── LICENSE                                   # Lisensi MIT
├── install.ps1 / install.sh                  # Installer 1 baris lintas agen
├── assets/
│   ├── previews/*.gif                        # 6 preview animasi ringan untuk galeri README
│   └── samples/*.mp4                         # 6 sample video 720x1280 9:16 lengkap dengan SFX offline
├── references/
│   ├── brand-kit.md                          # Schema Brand Kit white-label, watermark, source credit & alur agensi
│   ├── threejs-3d-pack.md                    # 3D Motion Pack 2-tier (CSS 3D tilt + Three.js BarChart3D/PhoneMockup3D/LogoMedallion3D)
│   ├── themes-and-templates.md               # 6 preset tema, 4 template, safe zone & schema Zod
│   ├── components-and-sfx.md                 # Blueprint komponen utama Remotion 4 & panduan mix SFX
│   ├── viral-effects-and-components.md       # Text Behind Subject, CounterStat, ChapterBar, CTA End-Card
│   ├── multiplatform-and-bilingual.md        # Safe zone 9:16 / 4:5 / 1:1 / 16:9 & caption 2 bahasa
│   ├── longform-clipper.md                   # AI Viral Scorer (0-100), face-track crop, cover still & publish kit
│   ├── faceless-script-to-video.md           # Workflow C: default Three.js 3D tanpa gambar, parser skrip bertag, TTS/BYO-VO & ambient BGM
│   ├── casefile-mystery.md                   # Paket dokumenter 2.5D Investigasi & Misteri (papan benang merah, dokumen sensor, radar, timeline)
│   └── prism-diorama-3d.md                   # Engine 3D Orisinal Prism Diorama (cahaya volumetrik, panggung miniatur, hemat ~90% token)
├── dev/                                      # Harness self-check: bash dev/check.sh [--render] [--e2e] (smoke CLI, fixture validator, tsc strict, still, prism.py end-to-end)
├── templates/
│   ├── prism-3d-pack/                        # 10 varian visual 3D Three.js reusable untuk podcast/explainer (scaffold_3d_pack.py)
│   ├── prism-clip/                           # Engine klip talking-head/podcast: segmen potong, caption per kata (3 layout x 7 tema), hook, callout, brand, CTA, cover (scaffold_clip.py)
│   ├── prism-casefile/                       # Engine dokumenter 2.5D investigasi & misteri reusable (scaffold_casefile.py)
│   └── prism-diorama/                        # Engine diorama 3D Three.js reusable (dipasang lewat scaffold_diorama.py)
└── scripts/
    ├── init_brand.py                         # Manajer Brand Kit white-label multi-channel / klien
    ├── setup_runtime.py                      # Shared runtime linker sekali install (tanpa npm install ulang tiap project!)
    ├── scaffold_3d_pack.py                   # Installer 1 perintah untuk 10 varian visual 3D Three.js
    ├── scaffold_clip.py                      # Memasang engine Prism Clip ke src/clip/ (otomatis lewat prism.py --engine clip)
    ├── scaffold_casefile.py                  # Installer 1 perintah untuk template 2.5D investigasi & misteri
    ├── scaffold_diorama.py                   # Installer 1 perintah untuk engine 3D reusable Prism Diorama
    ├── fetch_media.py                        # Downloader yt-dlp hemat kuota (subtitle & per segmen)
    ├── fetch_broll.py                        # Pengambil segmen B-roll YouTube Long (muted 30fps CFR 1920x1080 + kredit sumber)
    ├── export_chapters.py                    # Generator YouTube Chapters 00:00 & penggabung render per-bab lossless FFmpeg
    ├── smart_crop.py                         # Reframe 16:9 -> 9:16 OpenCV face-track & 2-speaker podcast split
    ├── enhance_audio.py                      # Cleanup suara & normalisasi 2-pass -14 LUFS
    ├── detect_cuts.py                        # Detektor jeda diam adaptif FFmpeg & generator cut-list
    ├── process_captions.py                   # Filter filler words ID/EN, highlighter keyword & export SRT
    ├── generate_hook_tts.py                  # Opsional: generator suara TTS Hook Cold-Open 2-4 dtk (-14 LUFS) untuk pembuka podcast
    ├── sync_timeline.py                      # Sinkronisasi presisi subtitle, SRT, offset cold-open opsional & cue visual/3D berbasis kata
    ├── generate_tts.py                       # Skrip bertag -> Edge Neural TTS + timestamp kata + 4 mood BGM auto-ducking
    ├── mix_bgm.py                            # Bed BGM sepanjang video: 4 mood atau lagu sendiri, loop tanpa celah, level pas & ducking
    ├── transcribe.py                         # Transkripsi Whisper lokal per kata (whisper.cpp / openai-whisper) -> Caption[] JSON + SRT
    ├── fetch_whisper_model.py                # Unduh model ggml whisper.cpp (default large-v3-turbo-q5_0) ke prism-clips/_models
    ├── doctor.py                             # Cek / install semua dependensi per OS (prism.py doctor)
    ├── score_highlights.py                   # Pra-filter Workflow B 0-token: memilih kandidat jendela 30-65 detik dari .srt/.vtt panjang (auto-sub bergulir OK)
    ├── prism.py                              # Orchestrator satu perintah yang bisa dilanjutkan: new / run / status (setup -> audio -> plan -> validate -> render -> qa -> deliver)
    ├── validate_plan.py                      # Validator plan Casefile/Diorama pra-render (skema, timeline, caption, aset)
    ├── verify_render.py                      # QA otomatis pasca-render 0-token (black/frozen frame, A/V sync, -14 LUFS) + contact sheet 3x2
    └── generate_sfx.py                       # Synthesizer SFX WAV offline tanpa dependensi eksternal
```

---

## Lisensi

MIT — lihat [LICENSE](LICENSE).
