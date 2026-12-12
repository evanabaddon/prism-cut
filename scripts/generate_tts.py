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


def duck_bgm_against_voice(
    bgm_wav: Path,
    voice_wav: Path,
    out_wav: Path,
    threshold: float = 0.025,
    ratio: float = 7.0,
    attack_ms: int = 35,
    release_ms: int = 420,
) -> None:
    """Apply FFmpeg sidechaincompress so BGM ducks automatically under speech and swells in pauses."""
    filter_complex = (
        "[0:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=mono[bgm];"
        "[1:a]highpass=f=100,aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=mono[key];"
        f"[bgm][key]sidechaincompress=threshold={threshold}:ratio={ratio}:"
        f"attack={attack_ms}:release={release_ms}:makeup=1:knee=3[ducked]"
    )
    tmp_out = out_wav.with_suffix(".ducking.tmp.wav")
    proc = run_cmd(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(bgm_wav),
            "-i",
            str(voice_wav),
            "-filter_complex",
            filter_complex,
            "-map",
            "[ducked]",
            "-ar",
            "48000",
            "-ac",
            "1",
            "-c:a",
            "pcm_s16le",
            str(tmp_out),
        ]
    )
    if proc.returncode != 0:
        if tmp_out.exists():
            tmp_out.unlink()
        raise RuntimeError(f"FFmpeg sidechaincompress ducking failed: {proc.stderr}")
    tmp_out.replace(out_wav)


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
    if args.generate_ambient_bgm or args.duck_bgm:
        ambient_path = args.out_dir / "ambient-pad.wav"
        generate_ambient_pad_wav(ambient_path, total_sec, mood=args.bgm_mood)
        if args.duck_bgm:
            duck_bgm_against_voice(ambient_path, narration_out, ambient_path)
            bgm_ducked = True

    storyboard = {
        "voice": args.voice,
        "fps": args.fps,
        "totalDurationSec": total_sec,
        "totalDurationInFrames": total_frames,
        "narrationFile": "audio/narration.wav",
        "ambientBgmFile": "audio/ambient-pad.wav" if ambient_path else None,
        "bgmMood": args.bgm_mood if ambient_path else None,
        "bgmDucked": bgm_ducked,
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
        help="Apply FFmpeg sidechaincompress auto-ducking against narration.wav (BGM dips under speech & swells in pauses)",
    )
    args = parser.parse_args()
    if not args.script.exists():
        print(f"Error: script file not found: {args.script}", file=sys.stderr)
        return 1
    return asyncio.run(build_all(args))


if __name__ == "__main__":
    raise SystemExit(main())
