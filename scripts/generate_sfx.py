#!/usr/bin/env python3
"""
Offline tactile SFX WAV generator for Prism Cut (zero external dependencies).

Synthesizes crisp, royalty-free short-form editing sound effects directly into
a Remotion project's public/sfx/ directory:
  - pop.wav    : snappy upward bubble pop for callouts & active badges
  - bloop.wav  : playful rubbery bounce bloop for kinetic highlights
  - whoosh.wav : smooth air sweep for transitions & hook banners
  - ding.wav   : clean harmonic bell chime for stats & key takeaways
  - click.wav  : tight tactile UI click for bullets & micro-cues
"""

import argparse
import math
import random
import struct
import wave
from pathlib import Path

SAMPLE_RATE = 44100


def write_wav(path: Path, samples: list[float]) -> None:
    peak = max((abs(s) for s in samples), default=1.0)
    scale = 0.88 / peak if peak > 1e-6 else 1.0
    pcm = bytearray()
    for s in samples:
        val = max(-1.0, min(1.0, s * scale))
        pcm.extend(struct.pack("<h", int(val * 32767)))

    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(bytes(pcm))


def gen_pop() -> list[float]:
    duration = 0.14
    n = int(SAMPLE_RATE * duration)
    out: list[float] = []
    phase = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        prog = t / duration
        freq = 240.0 * (4.2 ** prog)
        phase += 2.0 * math.pi * freq / SAMPLE_RATE
        env = math.sin(min(1.0, prog / 0.12) * math.pi / 2.0) * math.exp(-t * 26.0)
        sample = (math.sin(phase) + 0.25 * math.sin(phase * 2.0)) * env
        out.append(sample)
    return out


def gen_bloop() -> list[float]:
    duration = 0.22
    n = int(SAMPLE_RATE * duration)
    out: list[float] = []
    phase = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        prog = t / duration
        freq = 320.0 + 520.0 * math.sin(prog * math.pi * 0.85)
        phase += 2.0 * math.pi * freq / SAMPLE_RATE
        attack = min(1.0, t / 0.01)
        decay = math.exp(-t * 14.0)
        out.append(math.sin(phase) * attack * decay)
    return out


def gen_whoosh() -> list[float]:
    duration = 0.34
    n = int(SAMPLE_RATE * duration)
    rng = random.Random(42)
    out: list[float] = []
    lp1 = 0.0
    lp2 = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        prog = t / duration
        bell = math.sin(prog * math.pi) ** 1.6
        cutoff = 0.03 + 0.24 * bell
        noise = rng.uniform(-1.0, 1.0)
        lp1 += cutoff * (noise - lp1)
        lp2 += (cutoff * 0.65) * (lp1 - lp2)
        band = lp1 - lp2 * 0.65
        out.append(band * bell)
    return out


def gen_ding() -> list[float]:
    duration = 0.55
    n = int(SAMPLE_RATE * duration)
    out: list[float] = []
    partials = [(1046.5, 1.0, 7.0), (2093.0, 0.45, 11.0), (3136.0, 0.2, 16.0)]
    for i in range(n):
        t = i / SAMPLE_RATE
        attack = min(1.0, t / 0.004)
        sample = sum(
            amp * math.sin(2.0 * math.pi * freq * t) * math.exp(-t * decay)
            for freq, amp, decay in partials
        )
        out.append(sample * attack)
    return out


def gen_click() -> list[float]:
    duration = 0.055
    n = int(SAMPLE_RATE * duration)
    rng = random.Random(7)
    out: list[float] = []
    for i in range(n):
        t = i / SAMPLE_RATE
        tone = math.sin(2.0 * math.pi * 1650.0 * t) * math.exp(-t * 95.0)
        snap = rng.uniform(-1.0, 1.0) * math.exp(-t * 180.0) * 0.45
        out.append(tone + snap)
    return out


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate offline WAV sound effects for Prism Cut."
    )
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=Path("public/sfx"),
        help="Destination folder for WAV files (default: public/sfx)",
    )
    args = parser.parse_args()

    generators = {
        "pop.wav": gen_pop,
        "bloop.wav": gen_bloop,
        "whoosh.wav": gen_whoosh,
        "ding.wav": gen_ding,
        "click.wav": gen_click,
    }

    for filename, fn in generators.items():
        target = args.out_dir / filename
        write_wav(target, fn())
        print(f"Generated {target}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
