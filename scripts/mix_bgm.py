#!/usr/bin/env python3
"""
Exact-length, auto-ducked BGM bed for any Prism Cut workflow (A talking-head, B podcast clips, C faceless).

The bed is leveled so it plays at volume 1.0 under -14 LUFS speech: `--level-lufs` in pauses (default -20),
`--duck-db` lower while a sentence is spoken (default -8). Short tracks are looped with equal-power crossfades
after trimming their head/tail silence, so loop seams never go quiet. Never use `<Audio loop>` for BGM:
render the bed at the composition's length and play it once.

Examples:
  # Procedural bed ducked against a narration:
  python scripts/mix_bgm.py --voice public/audio/narration.wav --mood tense-pulse --out public/audio/ambient-pad.wav

  # Your own track, looped seamlessly and ducked against the EDITED clip timeline (Workflow A/B):
  python scripts/mix_bgm.py --voice public/raw-clean.mp4 --timeline src/data/timeline-synced.json \\
    --bgm my-track.mp3 --out public/audio/bgm-bed.wav
"""

import argparse
import json
import subprocess
import sys
import tempfile
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPT_DIR))
from generate_tts import (  # noqa: E402
    BED_LUFS,
    BGM_MOODS,
    DUCK_DB,
    finish_bgm_bed,
    generate_ambient_pad_wav,
    loop_track_wav,
    probe_duration_sec,
)


def edited_voice(source: Path, timeline_file: Path, out_wav: Path) -> float:
    """Rebuild the voice as heard after cuts: each kept segment placed at its edited start time."""
    timeline = json.loads(timeline_file.read_text(encoding="utf-8"))
    segments = timeline.get("segments") or []
    fps = float(timeline.get("fps") or 30)
    total = float(timeline.get("totalDurationSec") or timeline.get("totalDurationInFrames", 0) / fps)
    if not segments or total <= 0:
        raise RuntimeError(f"{timeline_file} has no segments / duration (expected sync_timeline.py output)")
    parts, labels = [], []
    for i, seg in enumerate(segments):
        start = float(seg["sourceStartMs"]) / 1000
        end = float(seg["sourceEndMs"]) / 1000
        delay = int(round(float(seg["editedStartMs"])))
        parts.append(
            f"[0:a]atrim={start:.3f}:{end:.3f},asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=mono,"
            f"adelay={delay}:all=1[s{i}]"
        )
        labels.append(f"[s{i}]")
    graph = ";".join(parts) + f";{''.join(labels)}amix=inputs={len(labels)}:normalize=0:duration=longest,apad,atrim=0:{total:.3f}[v]"
    proc = subprocess.run(
        ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(source), "-filter_complex", graph,
         "-map", "[v]", "-ar", "48000", "-ac", "1", "-c:a", "pcm_s16le", str(out_wav)],
        capture_output=True, text=True,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"could not rebuild the edited voice track: {proc.stderr[-600:]}")
    return total


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Render an exact-length BGM bed (procedural mood or your track, seamlessly looped), "
        "leveled and ducked under speech; play it once at volume 1.0."
    )
    parser.add_argument("--voice", type=Path, help="Narration/video whose speech the bed ducks under")
    parser.add_argument("--timeline", type=Path, help="sync_timeline.py JSON: duck against the edited (cut) timeline of --voice")
    parser.add_argument("--duration", type=float, help="Bed length in seconds (default: --timeline or --voice length)")
    parser.add_argument("--out", type=Path, required=True, help="Output WAV (48 kHz stereo)")
    parser.add_argument("--mood", choices=BGM_MOODS, default="warm-piano", help="Procedural mood when --bgm is not given")
    parser.add_argument("--bgm", type=Path, help="Your own track (.mp3/.wav/.m4a); looped with crossfades to the bed length")
    parser.add_argument("--level-lufs", type=float, default=BED_LUFS,
                        help=f"Bed loudness in pauses (default: {BED_LUFS:g}; -24 quieter, -17 louder)")
    parser.add_argument("--duck-db", type=float, default=DUCK_DB, help=f"Dip while speech plays, dB (default: {DUCK_DB:g})")
    parser.add_argument("--no-duck", action="store_true", help="Keep the bed flat (no speech ducking)")
    parser.add_argument("--mix-voice", action="store_true", help="Also write voice + bed premixed into --out (bed stays at 1.0)")
    args = parser.parse_args()

    if args.voice is not None and not args.voice.exists():
        print(f"Error: voice/video file not found: {args.voice}", file=sys.stderr)
        return 1
    if args.timeline is not None and (args.voice is None or not args.timeline.is_file()):
        print("Error: --timeline needs an existing timeline JSON and --voice (the uncut source)", file=sys.stderr)
        return 1
    if args.bgm is not None and not args.bgm.exists():
        print(f"Error: BGM track not found: {args.bgm}", file=sys.stderr)
        return 1
    if args.mix_voice and args.voice is None:
        print("Error: --mix-voice needs --voice", file=sys.stderr)
        return 1

    args.out.parent.mkdir(parents=True, exist_ok=True)
    try:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            key = args.voice
            if args.timeline:
                key = tmp_dir / "voice-edited.wav"
                dur_sec = edited_voice(args.voice, args.timeline, key)
            elif args.voice:
                dur_sec = probe_duration_sec(args.voice)
            else:
                dur_sec = 0.0
            dur_sec = args.duration or dur_sec
            if dur_sec <= 0.1:
                print("Error: give --duration, --voice or --timeline to set the bed length", file=sys.stderr)
                return 1

            raw_bgm = tmp_dir / "raw.wav"
            if args.bgm is not None:
                loop_track_wav(args.bgm, dur_sec, raw_bgm)
                source_label = str(args.bgm)
            else:
                generate_ambient_pad_wav(raw_bgm, dur_sec, mood=args.mood)
                source_label = f"procedural:{args.mood}"

            bed = tmp_dir / "bed.wav"
            info = finish_bgm_bed(
                raw_bgm, bed, dur_sec, voice=None if args.no_duck else key,
                level_lufs=args.level_lufs, duck_db=args.duck_db,
            )
            if args.mix_voice:
                proc = subprocess.run(
                    ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(key), "-i", str(bed),
                     "-filter_complex",
                     "[0:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo[v];"
                     "[1:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo[b];"
                     "[v][b]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.95[m]",
                     "-map", "[m]", "-t", f"{dur_sec:.3f}", "-ar", "48000", "-c:a", "pcm_s16le", str(args.out)],
                    capture_output=True, text=True,
                )
                if proc.returncode != 0:
                    print(f"Error mixing voice and bed: {proc.stderr[-600:]}", file=sys.stderr)
                    return 1
            else:
                bed.replace(args.out)
    except RuntimeError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1

    print(json.dumps({
        "status": "ok",
        "source": source_label,
        "voiceKey": str(args.voice) if args.voice else None,
        "editedTimeline": str(args.timeline) if args.timeline else None,
        "mixedWithVoice": args.mix_voice,
        "durationSec": round(probe_duration_sec(args.out), 3),
        "levelLufs": info["levelLufs"],
        "duckDb": info["duckDb"],
        "playAt": "volume 1.0, once, from frame 0 (no <Audio loop>)",
        "output": str(args.out),
    }, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
