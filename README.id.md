# Prism Cut

> [English](README.md) | **Bahasa Indonesia**

Skill editing video pendek *hybrid* dan paket *motion design* multi-tema untuk AI coding agent (**Google Antigravity**, **Claude Code**, **Codex**, dll.) yang dibangun di atas **Remotion 4** dan **FFmpeg**.

Ubah rekaman *talking-head* mentah menjadi video **9:16 TikTok / Instagram Reels / YouTube Shorts** yang rapi hanya lewat prompt bahasa natural—lengkap dengan potong jeda diam otomatis (*auto-cut silence*), caption dinamis per kata, *punch-in zoom*, *hook banner*, *callout card*, B-roll *cutaway* tanpa memutus suara, serta *sound effects* (SFX) offline.

---

## Galeri Demo (Live Showcase)

Keenam tema warna bawaan dan keempat template layout di bawah ini dirender langsung menggunakan **Remotion 4** dengan token tema `prism-cut`, template layout, dan SFX offline tanpa dependensi eksternal (`scripts/generate_sfx.py`).

| `citrus-pulse` + `clean-modern` | `emerald-bounce` + `pop-kinetic` | `cobalt-spark` + `split-broll` |
| :---: | :---: | :---: |
| ![Preview Citrus Clean](assets/previews/citrus-clean.gif) | ![Preview Emerald Kinetic](assets/previews/emerald-kinetic.gif) | ![Preview Cobalt B-Roll](assets/previews/cobalt-broll.gif) |
| [Tonton MP4 + SFX](assets/samples/citrus-clean.mp4) | [Tonton MP4 + SFX](assets/samples/emerald-kinetic.mp4) | [Tonton MP4 + SFX](assets/samples/cobalt-broll.mp4) |

| `crimson-noir` + `editorial-frame` | `violet-neon` + `pop-kinetic` | `monochrome-clean` + `clean-modern` |
| :---: | :---: | :---: |
| ![Preview Crimson Editorial](assets/previews/crimson-editorial.gif) | ![Preview Violet Kinetic](assets/previews/violet-kinetic.gif) | ![Preview Monochrome Clean](assets/previews/monochrome-clean.gif) |
| [Tonton MP4 + SFX](assets/samples/crimson-editorial.mp4) | [Tonton MP4 + SFX](assets/samples/violet-kinetic.mp4) | [Tonton MP4 + SFX](assets/samples/monochrome-clean.mp4) |

---

## Kenapa Pakai Prism Cut (Meski Sudah Punya Remotion)?

Kalau kamu sudah memasang **Remotion Agent Skills** resmi, mungkin muncul pertanyaan: *apa bedanya dan kenapa `prism-cut` tetap berguna?*

Skill resmi Remotion mengajarkan agen AI **cara menulis kode Remotion yang valid** (API, sintaks, Studio, render). **Prism Cut** bekerja di atasnya sebagai **alur kerja editing siap pakai & sistem desain multi-tema**, sehingga kamu tidak perlu mengulang prompt panjang soal potong jeda diam, margin *safe zone*, palet warna, ritme *zoom*, atau SFX setiap kali mengedit video baru.

| Kemampuan | Hanya Skill Resmi Remotion | Remotion + Prism Cut |
| :--- | :--- | :--- |
| Best practice & API Remotion 4 | Sudah ada | Terhubung langsung ke skill resmi (tanpa duplikasi) |
| Potong jeda diam otomatis (*auto-cut dead air*) | Jalankan perintah FFmpeg manual tiap sesi | **Script bawaan `detect_cuts.py`** (deteksi loudness EBU R128 + padding napas + penanda *punch-zoom* JSON) |
| Sound effects (SFX) siap pakai offline | Cari/unduh manual dari internet | **Script bawaan `generate_sfx.py`** menghasilkan WAV `pop`, `bloop`, `whoosh`, `ding`, `click` secara lokal |
| Tema warna & custom hex siap pakai | Bangun ulang dari nol tiap video | **6 tema siap pakai + custom warna hex** yang bisa diubah *live* di Remotion Studio (Zod) |
| Template layout & *safe zone* 9:16 | Harus tulis ulang margin di setiap prompt | **4 template layout** (`clean-modern`, `pop-kinetic`, `split-broll`, `editorial-frame`) dengan batas aman tombol UI TikTok/Reels/Shorts |

---

## Pilihan Tema Warna Bawaan

| Preset Tema | Warna Utama | Warna Sekunder | Karakter Visual |
| :--- | :--- | :--- | :--- |
| `citrus-pulse` | `#FF6B00` | `#FFB300` | Oranye hangat segar, energik & snappy |
| `emerald-bounce` | `#10B981` | `#A3E635` | Hijau emerald/lime segar, animasi membal halus |
| `cobalt-spark` | `#2563EB` | `#38BDF8` | Biru elektrik & cyan tajam, cocok untuk konten SaaS & AI |
| `crimson-noir` | `#E11D48` | `#FB7185` | Kontras gelap sinematik dengan pendar merah crimson |
| `violet-neon` | `#7C3AED` | `#EC4899` | Ungu & magenta neon tegas, gaya kreatif & modern |
| `monochrome-clean` | `#FFFFFF` | `#D4D4D8` | Hitam-putih minimalis bersih ala editorial iPhone/Apple |
| `custom` | Bebas hex | Bebas hex | Timpa token warna apa pun langsung lewat prompt atau Remotion Studio |

## Pilihan Template Layout

| Template | Paling Cocok Untuk |
| :--- | :--- |
| `clean-modern` | Konten *talking-head* harian dengan caption *pill highlight* & *callout card* bersih |
| `pop-kinetic` | Hook penuh energi & reels viral dengan caption outline tebal & potongan zoom dinamis |
| `split-broll` | Demo produk & storytelling dengan B-roll *split-screen* tanpa memutus suara pembicara |
| `editorial-frame` | Konten authority/edukasi elegan dengan *vignette* halus & kartu lower-third minimalis |

---

## Prasyarat

### Wajib (Required)
- **Node.js (18+)** & `npx` (untuk menjalankan Remotion Studio & render video)
- **FFmpeg & FFprobe** tersedia di `PATH` (untuk deteksi & potong jeda diam adaptif)
- **Python 3.10+** (hanya memakai *standard library*—tidak perlu `pip install`)

### Sangat Disarankan (Recommended)
- **Official Remotion Agent Skills** — `prism-cut` mendelegasikan pembuatan project Remotion, transkripsi caption Whisper, preview Studio, dan render MP4 ke skill resmi Remotion agar selalu akurat dan mutakhir:
  ```bash
  npx skills add remotion-dev/skills
  ```
  *(Di Google Antigravity, kamu juga cukup mengaktifkan plugin resmi **Remotion**.)*

---

## Cara Instalasi

### Google Antigravity (Global — Aktif di Semua Workspace)

```bash
git clone https://github.com/evanabaddon/prism-cut.git ~/.gemini/config/skills/prism-cut
```

Di Windows (PowerShell):

```powershell
git clone https://github.com/evanabaddon/prism-cut.git "$env:USERPROFILE\.gemini\config\skills\prism-cut"
```

### Khusus Satu Project (Workspace Lokal)

```bash
git clone https://github.com/evanabaddon/prism-cut.git .agents/skills/prism-cut
```

---

## Contoh Pemakaian

Cukup beri perintah natural ke agen AI kamu:

- *"Pakai skill `prism-cut` untuk edit `raw.mp4`, tema `cobalt-spark`, template `split-broll`."*
- *"Edit video talking-head ini dengan `prism-cut`, template `pop-kinetic`, warna custom `#FF2E93` dan `#FFE600`, tambahkan callout card untuk 3 poin utama."*
- *"Potong jeda diam dari `clip.mov`, generate SFX offline, lalu buka preview Remotion Studio."*

### Menjalankan Script Bantu Secara Terpisah

Deteksi jeda diam & buat daftar segmen potongan untuk Remotion:

```bash
python scripts/detect_cuts.py public/raw.mp4 --min-silence 0.45 --pad-before 0.08 --pad-after 0.10 --fps 30 --out src/data/cuts.json
```

Generate 5 file SFX WAV offline (`pop`, `bloop`, `whoosh`, `ding`, `click`):

```bash
python scripts/generate_sfx.py --out-dir public/sfx
```

---

## Struktur Repositori

```text
prism-cut/
├── SKILL.md                           # Alur kerja utama skill untuk agen AI
├── README.md                          # Dokumentasi Bahasa Inggris
├── README.id.md                       # Dokumentasi Bahasa Indonesia
├── assets/
│   ├── previews/*.gif                 # Preview animasi ringan untuk galeri README
│   └── samples/*.mp4                  # Sample video 720x1280 9:16 lengkap dengan SFX offline
├── references/
│   ├── themes-and-templates.md        # Preset tema, template, safe zone & schema Zod
│   └── components-and-sfx.md          # Blueprint komponen Remotion 4 & panduan mix SFX
└── scripts/
    ├── detect_cuts.py                 # Detektor jeda diam adaptif FFmpeg & generator cut-list
    └── generate_sfx.py                # Synthesizer SFX WAV offline tanpa dependensi eksternal
```

---

## Lisensi

MIT
