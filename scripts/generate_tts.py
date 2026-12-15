#!/usr/bin/env python3
"""
Tagged Script-to-Voiceover, Word-Timestamp Storyboard & Ambient Pad Generator
for Prism Cut Workflow C (Faceless Script-to-Video).

Parses emotionally tagged scripts like:
  [intrigue]
  Hati-hati dengan kalimat, "Aku nggak apa-apa."

  [twist]
  Padahal bisa jadi... mereka hanya tidak tahu harus bercerita kepada siapa.

Never prints or speaks the [tag] markers — uses them strictly to direct beat
pauses, Ken Burns motion direction, and scene mood metadata. Outputs:
  - narration.wav       : concatenated voiceover normalized to -14 LUFS
  - storyboard.json     : scene timings (frames & ms) + word-level captions
  - subtitles.srt       : clean standard SRT subtitles
  - ambient-pad.wav     : optional soft warm chord-pad BGM (pure Python stdlib)
"""

import argparse
import asyncio
import json
import math
import os
import re
import struct
import subprocess
import sys
import tempfile
import wave
from array import array
from pathlib import Path

BEAT_DIRECTIVE = {
    "intrigue": {"pauseAfterSec": 0.65, "rateDelta": -2, "kenBurns": "zoom-in", "mood": "mysterious"},
    "hook": {"pauseAfterSec": 0.60, "rateDelta": 0, "kenBurns": "zoom-in", "mood": "sharp"},
    "relate": {"pauseAfterSec": 0.50, "rateDelta": 0, "kenBurns": "pan-right", "mood": "warm"},
    "illusion": {"pauseAfterSec": 0.55, "rateDelta": -2, "kenBurns": "zoom-out", "mood": "calm"},
    "twist": {"pauseAfterSec": 0.75, "rateDelta": -5, "kenBurns": "zoom-in", "mood": "dramatic"},
    "reality": {"pauseAfterSec": 0.65, "rateDelta": -4, "kenBurns": "pan-left", "mood": "deep"},
    "punchline": {"pauseAfterSec": 0.90, "rateDelta": -4, "kenBurns": "zoom-in", "mood": "hopeful"},
    "cta": {"pauseAfterSec": 0.50, "rateDelta": 0, "kenBurns": "zoom-out", "mood": "clean"},
}

KEN_BURNS_CYCLE = ["zoom-in", "pan-right", "zoom-out", "pan-left"]


def parse_tagged_script(raw_text: str) -> list[dict]:
    """Parse [tag] blocks into clean spoken scenes (tags are never spoken)."""
    lines = raw_text.splitlines()
    scenes: list[dict] = []
    current_tag = "scene"
    current_lines: list[str] = []

    def flush():
        text = " ".join(l.strip() for l in current_lines if l.strip()).strip()
        if text:
            tag_key = current_tag.lower()
            meta = BEAT_DIRECTIVE.get(
                tag_key,
                {
                    "pauseAfterSec": 0.55,
                    "rateDelta": 0,
                    "kenBurns": KEN_BURNS_CYCLE[len(scenes) % len(KEN_BURNS_CYCLE)],
                    "mood": "cinematic",
                },
            )
            scenes.append(
                {
                    "index": len(scenes),
                    "beatTag": tag_key,
                    "text": text,
                    "pauseAfterSec": meta["pauseAfterSec"],
                    "rateDelta": meta["rateDelta"],
                    "kenBurns": meta["kenBurns"],
                    "mood": meta["mood"],
                }
            )

    tag_re = re.compile(r"^\s*\[([a-zA-Z0-9_\-\s]+)\]\s*$")
    for line in lines:
        m = tag_re.match(line)
        if m:
            flush()
            current_tag = m.group(1).strip().lower()
            current_lines = []
        else:
            stripped = line.strip()
            if stripped:
                current_lines.append(stripped)
    flush()
    return scenes


def run_cmd(cmd: list[str]) -> subprocess.CompletedProcess:
    return subprocess.run(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="replace",
    )


def probe_duration_sec(audio_path: Path) -> float:
    proc = run_cmd(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "csv=p=0",
            str(audio_path),
        ]
    )
    if proc.returncode != 0:
        raise RuntimeError(f"ffprobe failed for {audio_path}: {proc.stderr}")
    return float(proc.stdout.strip())


async def synth_scene_edge_tts(
    text: str, voice: str, rate_pct: int, pitch_hz: int, out_mp3: Path
) -> list[dict]:
    import edge_tts  # type: ignore

    kwargs: dict = {"voice": voice, "boundary": "WordBoundary"}
    if rate_pct != 0:
        kwargs["rate"] = f"{rate_pct:+d}%"
    if pitch_hz != 0:
        kwargs["pitch"] = f"{pitch_hz:+d}Hz"

    last_err: Exception | None = None
    for attempt in range(3):
        try:
            communicate = edge_tts.Communicate(text, **kwargs)
            words: list[dict] = []
            with out_mp3.open("wb") as f:
                async for chunk in communicate.stream():
                    ctype = chunk.get("type")
                    if ctype == "audio":
                        f.write(chunk["data"])
                    elif ctype == "WordBoundary":
                        start_ms = int(round(chunk["offset"] / 10_000))
                        dur_ms = int(round(chunk["duration"] / 10_000))
                        words.append(
                            {
                                "text": chunk["text"],
                                "startMs": start_ms,
                                "endMs": start_ms + max(80, dur_ms),
                            }
                        )
            return words
        except Exception as exc:
            last_err = exc
            if attempt < 2:
                await asyncio.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"edge-tts failed after 3 attempts: {last_err}")


def fallback_word_timings(text: str, duration_ms: int) -> list[dict]:
    tokens = [t for t in text.split() if t]
    if not tokens:
        return []
    weights = [max(2, len(re.sub(r"\W+", "", t))) for t in tokens]
    total_w = sum(weights)
    cursor = 0.0
    out: list[dict] = []
    for tok, w in zip(tokens, weights):
        dur = duration_ms * (w / total_w)
        out.append(
            {
                "text": tok,
                "startMs": int(round(cursor)),
                "endMs": int(round(cursor + max(90, dur))),
            }
        )
        cursor += dur
    return out


BGM_MOODS = ("warm-piano", "tense-pulse", "hopeful-dawn", "documentary-minimal")


def generate_ambient_pad_wav(
    out_wav: Path, duration_sec: float, mood: str = "warm-piano"
) -> None:
    """Synthesize copyright-free procedural BGM in 4 distinct moods (pure Python stdlib).

    Moods:
      - warm-piano          : felt electric piano & warm pad (Am7 -> Fmaj7 -> Cmaj7 -> G6)
      - tense-pulse         : dark cinematic drone + 80 BPM heartbeat sub-pulse (Dm -> Bb -> Gm -> A7)
      - hopeful-dawn        : bright uplifting shimmer pad + pentatonic bell sparkles (Cmaj9 -> Gmaj7 -> Am9 -> Fmaj7)
      - documentary-minimal : crisp 96 BPM plucked marimba pulse over clean neutral bed (Em9 -> Cmaj7 -> Gmaj7 -> D6)
    """
    if mood not in BGM_MOODS:
        raise ValueError(f"Unsupported BGM mood '{mood}'. Choose from: {', '.join(BGM_MOODS)}")

    sr = 44100
    total_samples = int(sr * (duration_sec + 0.5))

    if mood == "warm-piano":
        chords = [
            [110.00, 164.81, 220.00, 261.63, 329.63],
            [87.31, 130.81, 174.61, 220.00, 261.63],
            [130.81, 196.00, 261.63, 329.63, 392.00],
            [98.00, 146.83, 196.00, 246.94, 329.63],
        ]
        chord_dur = 4.5
        lp_alpha = 0.068
        gain = 0.66
    elif mood == "tense-pulse":
        chords = [
            [73.42, 110.00, 146.83, 174.61, 220.00],  # Dm
            [58.27, 116.54, 146.83, 174.61, 233.08],  # Bb
            [98.00, 116.54, 146.83, 196.00, 233.08],  # Gm
            [55.00, 110.00, 138.59, 164.81, 220.00],  # A7 tension
        ]
        chord_dur = 4.0
        lp_alpha = 0.048
        gain = 0.64
    elif mood == "hopeful-dawn":
        chords = [
            [130.81, 196.00, 246.94, 293.66, 392.00],  # Cmaj9
            [98.00, 196.00, 246.94, 293.66, 369.99],   # Gmaj7
            [110.00, 164.81, 246.94, 261.63, 329.63],  # Am9
            [87.31, 174.61, 220.00, 261.63, 329.63],   # Fmaj7
        ]
        chord_dur = 4.0
        lp_alpha = 0.095
        gain = 0.64
    else:  # documentary-minimal
        chords = [
            [82.41, 164.81, 196.00, 246.94, 369.99],   # Em9
            [65.41, 130.81, 196.00, 246.94, 329.63],   # Cmaj7
            [98.00, 196.00, 246.94, 293.66, 369.99],   # Gmaj7
            [73.42, 146.83, 220.00, 246.94, 293.66],   # D6
        ]
        chord_dur = 3.75
        lp_alpha = 0.11
        gain = 0.60

    lp = 0.0
    pcm = bytearray()
    fade_in = int(sr * 1.4)
    fade_out = int(sr * 2.0)
    two_pi = 2.0 * math.pi

    for i in range(total_samples):
        t = i / sr
        c_pos = (t / chord_dur) % len(chords)
        c_idx = int(c_pos)
        next_idx = (c_idx + 1) % len(chords)
        frac = c_pos - c_idx
        xfade = max(0.0, min(1.0, (frac - 0.72) / 0.28))
        beat_in_chord = frac * chord_dur

        s1 = 0.0
        for j, freq in enumerate(chords[c_idx]):
            detune = 1.0 + (0.0018 if j % 2 == 0 else -0.0016)
            s1 += math.sin(two_pi * freq * t) + 0.35 * math.sin(two_pi * freq * detune * t)
        s2 = 0.0
        for j, freq in enumerate(chords[next_idx]):
            detune = 1.0 + (0.0018 if j % 2 == 0 else -0.0016)
            s2 += math.sin(two_pi * freq * t) + 0.35 * math.sin(two_pi * freq * detune * t)

        pad = ((1.0 - xfade) * s1 + xfade * s2) / 7.5
        layer = 0.0

        if mood == "warm-piano":
            # Soft felt electric-piano bloom on each chord change
            felt_env = math.exp(-beat_in_chord * 1.45) * min(1.0, beat_in_chord / 0.03)
            top_notes = chords[c_idx][2:]
            felt = sum(
                math.sin(two_pi * f * t) + 0.22 * math.sin(two_pi * f * 2.0 * t)
                for f in top_notes
            ) / max(1, len(top_notes))
            breath = 0.82 + 0.18 * math.sin(two_pi * 0.14 * t)
            raw = pad * breath + felt * felt_env * 0.28
        elif mood == "tense-pulse":
            # Dark 80 BPM (0.75s) low heartbeat pulse + subtle ominous shimmer
            pulse_t = t % 0.75
            thump_env = math.exp(-pulse_t * 9.5) * min(1.0, pulse_t / 0.012)
            sub_freq = chords[c_idx][0] * 0.5
            thump = math.sin(two_pi * max(42.0, sub_freq) * t) * thump_env * 0.52
            shimmer = 0.06 * math.sin(two_pi * chords[c_idx][-1] * 2.0 * t) * (
                0.5 + 0.5 * math.sin(two_pi * 0.33 * t)
            )
            raw = pad * 0.78 + thump + shimmer
        elif mood == "hopeful-dawn":
            # Gentle uplifting arpeggiated bell notes every 0.5s
            step_dur = 0.5
            step_idx = int(t / step_dur)
            step_t = t - step_idx * step_dur
            arp_notes = chords[c_idx][1:]
            note_f = arp_notes[step_idx % len(arp_notes)] * 2.0
            bell_env = math.exp(-step_t * 4.8) * min(1.0, step_t / 0.015)
            bell = (
                math.sin(two_pi * note_f * t) + 0.25 * math.sin(two_pi * note_f * 2.0 * t)
            ) * bell_env * 0.20
            breath = 0.85 + 0.15 * math.sin(two_pi * 0.18 * t)
            raw = pad * breath + bell
        else:  # documentary-minimal
            # Clean 96 BPM (0.625s/beat -> 0.3125s eighth-note) marimba/kalimba pluck
            pluck_dur = 0.3125
            p_idx = int(t / pluck_dur)
            p_t = t - p_idx * pluck_dur
            accent = 1.0 if (p_idx % 4 == 0) else (0.65 if p_idx % 2 == 0 else 0.38)
            pluck_notes = [chords[c_idx][1], chords[c_idx][2], chords[c_idx][3], chords[c_idx][4]]
            pf = pluck_notes[p_idx % len(pluck_notes)] * (2.0 if p_idx % 4 == 2 else 1.0)
            p_env = math.exp(-p_t * 14.0) * min(1.0, p_t / 0.008)
            pluck = math.sin(two_pi * pf * t) * p_env * accent * 0.34
            raw = pad * 0.52 + pluck

        lp += lp_alpha * (raw - lp)

        env = 1.0
        if i < fade_in:
            env = i / fade_in
        elif i > total_samples - fade_out:
            env = max(0.0, (total_samples - i) / fade_out)

        sample = max(-1.0, min(1.0, (lp + layer) * env * gain))
        pcm.extend(struct.pack("<h", int(sample * 32767)))

    out_wav.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(out_wav), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(bytes(pcm))


BED_LUFS = -20.0
DUCK_DB = -8.0
ENV_RATE = 100  # gain-envelope frames per second


def decode_mono_s16(path: Path, sr: int) -> array:
    """Decode any audio/video file's first audio stream to mono signed-16 PCM samples."""
    proc = subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-i", str(path), "-vn", "-ac", "1", "-ar", str(sr),
         "-f", "s16le", "-"],
        stdout=subprocess.PIPE, stderr=subprocess.PIPE,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"could not decode audio from {path}: {proc.stderr.decode(errors='replace')[-400:]}")
    samples = array("h")
    samples.frombytes(proc.stdout[: len(proc.stdout) // 2 * 2])
    if sys.byteorder == "big":
        samples.byteswap()
    return samples


def measure_lufs(path: Path) -> float | None:
    proc = run_cmd(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-vn", "-af", "ebur128", "-f", "null", "-"])
    found = re.findall(r"I:\s+(-?[0-9.]+) LUFS", proc.stderr)
    value = float(found[-1]) if found else None
    return value if value is not None and value > -70 else None


def speech_gain_envelope(
    voice: Path,
    n_frames: int,
    duck_db: float = DUCK_DB,
    hold_sec: float = 0.6,
    lookahead_sec: float = 0.15,
    attack_sec: float = 0.12,
    release_sec: float = 0.55,
) -> list[float]:
    """Per-10ms BGM gain in dB: steady `duck_db` while a sentence is spoken, 0 dB in real pauses.

    Gaps shorter than `hold_sec` (between words) stay ducked, so the bed never pumps on every word;
    the dip starts `lookahead_sec` before speech and eases with one-pole attack/release curves.
    """
    sr = 16000
    hop = sr // ENV_RATE
    pcm = decode_mono_s16(voice, sr)
    levels = []
    for i in range(0, len(pcm) - hop + 1, hop):
        chunk = pcm[i:i + hop]
        power = sum(s * s for s in chunk) / (hop * 32768.0 * 32768.0)
        levels.append(10.0 * math.log10(power + 1e-12))
    levels = (levels + [-120.0] * n_frames)[:n_frames]
    loud = sorted(levels)[int(0.95 * (len(levels) - 1))] if levels else -120.0
    threshold = max(-55.0, loud - 24.0)
    active = [lv > threshold for lv in levels]

    def runs(flags: list[bool], value: bool) -> list[tuple[int, int]]:
        out, i = [], 0
        while i < len(flags):
            if flags[i] == value:
                j = i
                while j < len(flags) and flags[j] == value:
                    j += 1
                out.append((i, j))
                i = j
            else:
                i += 1
        return out

    hold = int(hold_sec * ENV_RATE)
    for a, b in runs(active, False):
        if 0 < a and b < len(active) and b - a < hold:
            active[a:b] = [True] * (b - a)
    for a, b in runs(active, True):
        if b - a < 8:
            active[a:b] = [False] * (b - a)
    look = int(lookahead_sec * ENV_RATE)
    tail = int(0.1 * ENV_RATE)
    padded = active[:]
    for a, b in runs(active, True):
        lo, hi = max(0, a - look), min(len(active), b + tail)
        padded[lo:hi] = [True] * (hi - lo)

    k_attack = 1.0 - math.exp(-1.0 / (attack_sec * ENV_RATE))
    k_release = 1.0 - math.exp(-1.0 / (release_sec * ENV_RATE))
    gain, current = [], 0.0
    for is_speech in padded:
        target = duck_db if is_speech else 0.0
        current += (target - current) * (k_attack if target < current else k_release)
        gain.append(current)
    return gain


def loop_track_wav(track: Path, duration_sec: float, out_wav: Path, crossfade_sec: float = 2.0) -> None:
    """Exact-length music bed from a short track: trims head/tail silence (incl. MP3 encoder padding)
    and joins repeats with equal-power crossfades, so the loop seam never drops to silence."""
    with tempfile.TemporaryDirectory() as tmp:
        trimmed = Path(tmp) / "trimmed.wav"
        trim_af = (
            "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.02,areverse,"
            "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.02,areverse"
        )
        proc = run_cmd(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(track), "-vn", "-af", trim_af,
                        "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(trimmed)])
        if proc.returncode != 0:
            raise RuntimeError(f"could not read BGM track {track}: {proc.stderr[-400:]}")
        length = probe_duration_sec(trimmed)
        if length < 1.0:
            raise RuntimeError(f"BGM track {track} has under 1s of audible audio")
        fade = min(crossfade_sec, length / 4)
        copies = 1 if length >= duration_sec else math.ceil((duration_sec - fade) / (length - fade)) + 1
        cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error"]
        for _ in range(copies):
            cmd += ["-i", str(trimmed)]
        if copies == 1:
            graph, label = "[0:a]anull[out]", "[out]"
        else:
            parts, prev = [], "[0:a]"
            for i in range(1, copies):
                label = f"[x{i}]"
                parts.append(f"{prev}[{i}:a]acrossfade=d={fade:.3f}:c1=qsin:c2=qsin{label}")
                prev = label
            graph = ";".join(parts)
        cmd += ["-filter_complex", graph, "-map", label, "-t", f"{duration_sec:.3f}",
                "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(out_wav)]
        proc = run_cmd(cmd)
        if proc.returncode != 0:
            raise RuntimeError(f"BGM loop crossfade failed: {proc.stderr[-600:]}")


def finish_bgm_bed(
    bgm_wav: Path,
    out_wav: Path,
    duration_sec: float,
    voice: Path | None = None,
    level_lufs: float = BED_LUFS,
    duck_db: float = DUCK_DB,
    fade_in_sec: float = 1.0,
    fade_out_sec: float = 1.5,
) -> dict:
    """Level the bed to `level_lufs` (its loudness in pauses), apply the speech-gated duck envelope and
    end fades, and write an exact-length 48 kHz stereo WAV meant to play at volume 1.0 under -14 LUFS speech."""
    measured = measure_lufs(bgm_wav)
    if measured is None:
        raise RuntimeError(f"BGM {bgm_wav} is silent; nothing to level")
    n_frames = max(1, math.ceil(duration_sec * ENV_RATE))
    gain_db = speech_gain_envelope(voice, n_frames, duck_db) if voice else [0.0] * n_frames
    fin, fout = max(1, int(fade_in_sec * ENV_RATE)), max(1, int(fade_out_sec * ENV_RATE))
    frames = []
    for i, db in enumerate(gain_db):
        fade = min(1.0, i / fin, max(0.0, (n_frames - 1 - i) / fout))
        frames.append(10 ** (db / 20.0) * fade)
    step = 10  # 100 Hz envelope -> 1 kHz WAV, linearly interpolated between frames
    env = array("h")
    for i, cur in enumerate(frames):
        nxt = frames[min(i + 1, n_frames - 1)]
        env.extend(int(32767 * (cur + (nxt - cur) * s / step)) for s in range(step))
    if sys.byteorder == "big":
        env.byteswap()
    with tempfile.TemporaryDirectory() as tmp:
        env_wav = Path(tmp) / "env.wav"
        with wave.open(str(env_wav), "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(ENV_RATE * step)
            wf.writeframes(env.tobytes())
        graph = (
            f"[0:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,"
            f"volume={level_lufs - measured:.2f}dB,apad,atrim=0:{duration_sec:.3f}[b];"
            f"[1:a]aresample=48000,aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,"
            f"apad,atrim=0:{duration_sec:.3f}[e];"
            "[b][e]amultiply,alimiter=limit=0.89:level=disabled[out]"
        )
        tmp_out = Path(tmp) / "bed.wav"
        proc = run_cmd(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(bgm_wav), "-i", str(env_wav),
                        "-filter_complex", graph, "-map", "[out]", "-ar", "48000", "-c:a", "pcm_s16le", str(tmp_out)])
        if proc.returncode != 0:
            raise RuntimeError(f"BGM bed render failed: {proc.stderr[-600:]}")
        out_wav.parent.mkdir(parents=True, exist_ok=True)
        tmp_out.replace(out_wav)
    return {"levelLufs": level_lufs, "duckDb": duck_db if voice else 0.0, "sourceLufs": round(measured, 2)}


def format_srt_time(ms: int) -> str:
    ms = max(0, int(ms))
    h = ms // 3_600_000
    rem = ms % 3_600_000
    m = rem // 60_000
    rem %= 60_000
    s = rem // 1000
    return f"{h:02d}:{m:02d}:{s:02d},{rem % 1000:03d}"


def write_srt(words: list[dict], out_path: Path, words_per_cue: int = 4) -> None:
    lines: list[str] = []
    idx = 1
    for i in range(0, len(words), words_per_cue):
        chunk = words[i : i + words_per_cue]
        if not chunk:
            continue
        start = format_srt_time(chunk[0]["startMs"])
        end = format_srt_time(chunk[-1]["endMs"])
        txt = " ".join(w["text"].strip() for w in chunk).strip()
        if txt:
            lines.append(f"{idx}\n{start} --> {end}\n{txt}\n")
            idx += 1
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text("\n".join(lines), encoding="utf-8")


async def build_all(args: argparse.Namespace) -> int:
    raw_text = args.script.read_text(encoding="utf-8")
    scenes = parse_tagged_script(raw_text)
    if not scenes:
        print("Error: no spoken lines found in script.", file=sys.stderr)
        return 1

    args.out_dir.mkdir(parents=True, exist_ok=True)
    all_words: list[dict] = []
    storyboard_scenes: list[dict] = []
    narration_out = args.out_dir / "narration.wav"

    # Bring-Your-Own-VO mode: skip Edge TTS, normalize user's audio & align scenes
    if args.vo_file:
        if not args.vo_file.exists():
            print(f"Error: VO file not found: {args.vo_file}", file=sys.stderr)
            return 1
        proc_vo = run_cmd(
            [
                "ffmpeg",
                "-y",
                "-hide_banner",
                "-loglevel",
                "error",
                "-i",
                str(args.vo_file),
                "-af",
                "highpass=f=75,acompressor=threshold=-20dB:ratio=2.2:attack=15:release=140:makeup=1.5,loudnorm=I=-14:TP=-1.5:LRA=11",
                "-ar",
                "48000",
                "-ac",
                "1",
                "-c:a",
                "pcm_s16le",
                str(narration_out),
            ]
        )
        if proc_vo.returncode != 0:
            raise RuntimeError(f"FFmpeg VO normalize failed: {proc_vo.stderr}")
        total_sec = round(probe_duration_sec(narration_out), 3)
        total_ms = int(round(total_sec * 1000))
        weights = [max(4, len(sc["text"])) for sc in scenes]
        total_w = sum(weights)
        cursor_ms = 0
        for sc, w in zip(scenes, weights):
            seg_ms = int(round(total_ms * (w / total_w)))
            raw_w = fallback_word_timings(sc["text"], seg_ms)
            sc_words = []
            for item in raw_w:
                entry = {
                    "text": (" " if all_words else "") + item["text"].strip(),
                    "startMs": cursor_ms + item["startMs"],
                    "endMs": cursor_ms + item["endMs"],
                    "timestampMs": cursor_ms + (item["startMs"] + item["endMs"]) // 2,
                    "confidence": 0.9,
                }
                sc_words.append(entry)
                all_words.append(entry)
            sf = int(round((cursor_ms / 1000.0) * args.fps))
            ef = int(round(((cursor_ms + seg_ms) / 1000.0) * args.fps))
            storyboard_scenes.append(
                {
                    "index": sc["index"],
                    "beatTag": sc["beatTag"],
                    "text": sc["text"],
                    "kenBurns": sc["kenBurns"],
                    "mood": sc["mood"],
                    "startMs": cursor_ms,
                    "endMs": cursor_ms + seg_ms,
                    "startFrame": sf,
                    "endFrame": ef,
                    "durationInFrames": max(1, ef - sf),
                    "imageFile": f"scenes/scene-{sc['index'] + 1:02d}.jpg",
                    "words": sc_words,
                }
            )
            cursor_ms += seg_ms
    else:
        try:
            import edge_tts  # noqa: F401
        except ImportError:
            print(
                "Error: 'edge-tts' is not installed.\nInstall it with: pip install -U edge-tts",
                file=sys.stderr,
            )
            return 1

        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            concat_inputs: list[Path] = []
            cursor_ms = int(round(args.lead_in_sec * 1000))

            if args.lead_in_sec > 0:
                lead_wav = tmp_dir / "lead_silence.wav"
                run_cmd(
                    [
                        "ffmpeg",
                        "-y",
                        "-hide_banner",
                        "-loglevel",
                        "error",
                        "-f",
                        "lavfi",
                        "-i",
                        f"anullsrc=r=48000:cl=mono:d={args.lead_in_sec:.3f}",
                        "-c:a",
                        "pcm_s16le",
                        str(lead_wav),
                    ]
                )
                concat_inputs.append(lead_wav)

            for sc in scenes:
                mp3_path = tmp_dir / f"scene_{sc['index']:02d}.mp3"
                wav_path = tmp_dir / f"scene_{sc['index']:02d}.wav"
                eff_rate = args.rate + sc["rateDelta"]
                raw_words = await synth_scene_edge_tts(
                    sc["text"], args.voice, eff_rate, args.pitch, mp3_path
                )
                run_cmd(
                    [
                        "ffmpeg",
                        "-y",
                        "-hide_banner",
                        "-loglevel",
                        "error",
                        "-i",
                        str(mp3_path),
                        "-ar",
                        "48000",
                        "-ac",
                        "1",
                        "-c:a",
                        "pcm_s16le",
                        str(wav_path),
                    ]
                )
                dur_sec = probe_duration_sec(wav_path)
                dur_ms = int(round(dur_sec * 1000))
                if not raw_words:
                    raw_words = fallback_word_timings(sc["text"], dur_ms)

                scene_words: list[dict] = []
                for w in raw_words:
                    entry = {
                        "text": (" " if all_words else "") + w["text"].strip(),
                        "startMs": cursor_ms + w["startMs"],
                        "endMs": cursor_ms + w["endMs"],
                        "timestampMs": cursor_ms + (w["startMs"] + w["endMs"]) // 2,
                        "confidence": 1.0,
                    }
                    scene_words.append(entry)
                    all_words.append(entry)

                concat_inputs.append(wav_path)
                pause_sec = sc["pauseAfterSec"]
                pause_ms = int(round(pause_sec * 1000))
                if pause_sec > 0:
                    sil_wav = tmp_dir / f"pause_{sc['index']:02d}.wav"
                    run_cmd(
                        [
                            "ffmpeg",
                            "-y",
                            "-hide_banner",
                            "-loglevel",
                            "error",
                            "-f",
                            "lavfi",
                            "-i",
                            f"anullsrc=r=48000:cl=mono:d={pause_sec:.3f}",
                            "-c:a",
                            "pcm_s16le",
                            str(sil_wav),
                        ]
                    )
                    concat_inputs.append(sil_wav)

                scene_start_ms = cursor_ms if sc["index"] > 0 else 0
                scene_end_ms = cursor_ms + dur_ms + pause_ms
                start_frame = int(round((scene_start_ms / 1000.0) * args.fps))
                end_frame = int(round((scene_end_ms / 1000.0) * args.fps))

                storyboard_scenes.append(
                    {
                        "index": sc["index"],
                        "beatTag": sc["beatTag"],
                        "text": sc["text"],
                        "kenBurns": sc["kenBurns"],
                        "mood": sc["mood"],
                        "startMs": scene_start_ms,
                        "endMs": scene_end_ms,
                        "startFrame": start_frame,
                        "endFrame": end_frame,
                        "durationInFrames": max(1, end_frame - start_frame),
                        "imageFile": f"scenes/scene-{sc['index'] + 1:02d}.jpg",
                        "words": scene_words,
                    }
                )
                cursor_ms = scene_end_ms

            list_file = tmp_dir / "concat.txt"
            list_file.write_text(
                "\n".join(f"file '{p.as_posix()}'" for p in concat_inputs) + "\n",
                encoding="utf-8",
            )
            raw_joined = tmp_dir / "joined.wav"
            proc = run_cmd(
                [
                    "ffmpeg",
                    "-y",
                    "-hide_banner",
                    "-loglevel",
                    "error",
                    "-f",
                    "concat",
                    "-safe",
                    "0",
                    "-i",
                    str(list_file),
                    "-c",
                    "copy",
                    str(raw_joined),
                ]
            )
            if proc.returncode != 0:
                raise RuntimeError(f"FFmpeg concat failed: {proc.stderr}")

            # Normalize narration to -14 LUFS with gentle warm vocal polish
            proc2 = run_cmd(
                [
                    "ffmpeg",
                    "-y",
                    "-hide_banner",
                    "-loglevel",
                    "error",
                    "-i",
                    str(raw_joined),
                    "-af",
                    "highpass=f=75,acompressor=threshold=-20dB:ratio=2.2:attack=15:release=140:makeup=1.5,loudnorm=I=-14:TP=-1.5:LRA=11",
                    "-ar",
                    "48000",
                    "-ac",
                    "1",
                    "-c:a",
                    "pcm_s16le",
                    str(narration_out),
                ]
            )
            if proc2.returncode != 0:
                raise RuntimeError(f"FFmpeg loudnorm failed: {proc2.stderr}")

        total_sec = round(probe_duration_sec(narration_out), 3)
    total_frames = int(math.ceil(total_sec * args.fps))

    ambient_path = None
    bgm_ducked = False
    bed: dict = {}
    if args.generate_ambient_bgm or args.duck_bgm:
        ambient_path = args.out_dir / "ambient-pad.wav"
        with tempfile.TemporaryDirectory() as tmp:
            raw_pad = Path(tmp) / "pad.wav"
            generate_ambient_pad_wav(raw_pad, total_sec, mood=args.bgm_mood)
            bed = finish_bgm_bed(
                raw_pad, ambient_path, total_sec, voice=narration_out if args.duck_bgm else None,
                level_lufs=args.bgm_lufs, duck_db=args.duck_db,
            )
        bgm_ducked = args.duck_bgm

    storyboard = {
        "voice": args.voice,
        "fps": args.fps,
        "totalDurationSec": total_sec,
        "totalDurationInFrames": total_frames,
        "narrationFile": "audio/narration.wav",
        "ambientBgmFile": "audio/ambient-pad.wav" if ambient_path else None,
        "bgmMood": args.bgm_mood if ambient_path else None,
        "bgmDucked": bgm_ducked,
        "bgmLevelLufs": bed.get("levelLufs"),
        "bgmDuckDb": bed.get("duckDb"),
        "sceneCount": len(storyboard_scenes),
        "scenes": storyboard_scenes,
        "captions": all_words,
    }

    sb_path = args.out_dir / "storyboard.json"
    sb_path.write_text(json.dumps(storyboard, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    srt_path = args.out_dir / "subtitles.srt"
    write_srt(all_words, srt_path)

    print(
        json.dumps(
            {
                "status": "ok",
                "voice": args.voice,
                "sceneCount": len(storyboard_scenes),
                "wordCount": len(all_words),
                "totalDurationSec": total_sec,
                "totalDurationInFrames": total_frames,
                "narration": str(narration_out),
                "ambientBgm": str(ambient_path) if ambient_path else None,
                "bgmMood": args.bgm_mood if ambient_path else None,
                "bgmDucked": bgm_ducked,
                "storyboard": str(sb_path),
                "srt": str(srt_path),
            },
            indent=2,
        )
    )
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate Indonesian/English neural TTS voiceover, word timings, and ambient BGM from a tagged script."
    )
    parser.add_argument("script", type=Path, help="Path to tagged script .txt file")
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=Path("public/audio"),
        help="Output directory for narration.wav, storyboard.json, subtitles.srt",
    )
    parser.add_argument(
        "--voice",
        type=str,
        default="id-ID-ArdiNeural",
        help="Edge neural voice (e.g. id-ID-ArdiNeural, id-ID-GadisNeural, en-US-AndrewNeural)",
    )
    parser.add_argument(
        "--rate",
        type=int,
        default=-6,
        help="Base speech rate percentage delta (default: -6 for calm cinematic pacing)",
    )
    parser.add_argument(
        "--pitch",
        type=int,
        default=0,
        help="Optional voice pitch delta in Hz (default: 0 for maximum Edge TTS stability)",
    )
    parser.add_argument(
        "--vo-file",
        type=Path,
        default=None,
        help="Bring Your Own VO (.mp3/.wav): skips Edge TTS, normalizes your VO to -14 LUFS & aligns scenes",
    )
    parser.add_argument(
        "--lead-in-sec",
        type=float,
        default=0.45,
        help="Opening atmospheric silence before first word (default: 0.45s)",
    )
    parser.add_argument("--fps", type=int, default=30, help="Target FPS (default: 30)")
    parser.add_argument(
        "--generate-ambient-bgm",
        action="store_true",
        help="Also synthesize a copyright-free procedural BGM WAV (ambient-pad.wav)",
    )
    parser.add_argument(
        "--bgm-mood",
        choices=BGM_MOODS,
        default="warm-piano",
        help="Procedural BGM mood: warm-piano (default), tense-pulse, hopeful-dawn, documentary-minimal",
    )
    parser.add_argument(
        "--duck-bgm",
        action="store_true",
        help="Duck the BGM under narration.wav: a steady dip while each sentence is spoken, back up in real pauses",
    )
    parser.add_argument("--bgm-lufs", type=float, default=BED_LUFS,
                        help=f"BGM bed loudness in pauses, played at volume 1.0 (default: {BED_LUFS:g}; -24 = quieter, -17 = louder)")
    parser.add_argument("--duck-db", type=float, default=DUCK_DB,
                        help=f"Extra BGM dip while speech plays, in dB (default: {DUCK_DB:g})")
    args = parser.parse_args()
    if not args.script.exists():
        print(f"Error: script file not found: {args.script}", file=sys.stderr)
        return 1
    return asyncio.run(build_all(args))


if __name__ == "__main__":
    raise SystemExit(main())
