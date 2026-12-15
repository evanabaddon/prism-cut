#!/usr/bin/env python3
"""
Zero-token highlight PRE-FILTER for Workflow B (long-form / podcast clipper).

Reads a long transcript (.srt / .vtt, incl. rolling YouTube auto-subs, or a
Caption[] JSON), builds sentence-aligned 30-65s windows and ranks them with
cheap text signals that mirror the 4-factor viral rubric:

  hook (30)        first sentence: question, number/stat, hook words, direct address
  payoff (25)      contrast + conclusion markers, payoff near the end
  standalone (25)  no opening connective/pronoun, no "as I said earlier", ends on a sentence
  share (20)       "you"-address, laughter, numbers, quotable lexicon

The agent then reads ONLY the ~8 shortlisted windows (a few hundred words)
instead of a 20k-word transcript, assigns the final rubric score, and writes
src/data/highlights.json. Each candidate carries a ready --section string for
scripts/fetch_media.py.

Usage:
    python scripts/score_highlights.py public/source/episode.id.srt
    python scripts/score_highlights.py episode.en.vtt --top 8 --min-sec 30 --max-sec 65 --out src/data/highlight-candidates.json
"""

import argparse
import html
import json
import math
import re
import sys
from pathlib import Path

TIME_RE = re.compile(
    r"(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})\s*-->\s*(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})"
)
TAG_RE = re.compile(r"<[^>]+>|\{\\[^}]*\}")
BRACKET_RE = re.compile(r"[\[(][^\])]{1,30}[\])]")
NUMBER_RE = re.compile(r"\d|%|\b(?:rp|usd|juta|miliar|ribu|persen|percent|million|billion|thousand)\b", re.I)
TERMINAL_RE = re.compile(r"[.!?…]['\"”’)]*$")

HOOK_WORDS = {
    "ternyata", "rahasia", "jangan", "kesalahan", "salah", "faktanya", "sebenarnya", "bohong", "mitos",
    "gila", "bayangin", "bayangkan", "kenapa", "gimana", "bagaimana", "stop", "berhenti", "tidak", "nggak",
    "gak", "pernah", "semua", "satu-satunya", "terbesar", "paling", "why", "how", "mistake", "never",
    "secret", "truth", "nobody", "everyone", "wrong", "stop", "actually", "biggest", "worst", "imagine",
}
STORY_OPENERS = ("waktu itu", "dulu", "suatu hari", "pernah", "i remember", "one day", "back when", "true story")
CONTRAST_WORDS = {"tapi", "namun", "ternyata", "padahal", "justru", "malah", "but", "however", "actually", "instead"}
PAYOFF_WORDS = {
    "jadi", "intinya", "makanya", "akhirnya", "kesimpulannya", "pelajarannya", "kuncinya", "solusinya",
    "karena", "so", "therefore", "lesson", "point", "key", "because", "finally", "that's why",
}
OPENING_DEPENDENT = {
    "dan", "tapi", "terus", "trus", "lalu", "nah", "jadi", "itu", "ini", "yang", "dia", "mereka", "makanya",
    "and", "but", "so", "then", "that", "this", "it", "he", "she", "they", "which", "also",
}
BACKREFERENCE = ("tadi", "sebelumnya", "yang saya bilang", "seperti yang", "as i said", "earlier", "like i mentioned")
YOU_WORDS = {"kamu", "kalian", "anda", "lo", "lu", "elo", "you", "your"}
SHARE_WORDS = {"wajib", "harus", "penting", "simpan", "share", "bagikan", "must", "should", "remember", "never forget"}
LAUGH_TOKENS = ("tertawa", "tawa", "laugh", "laughter", "haha", "wkwk")
NOISE_TOKENS = ("musik", "music", "applause", "tepuk tangan", "suara", "silence", "hening")


def to_ms(h: str | None, m: str, s: str, ms: str) -> int:
    return ((int(h or 0) * 60 + int(m)) * 60 + int(s)) * 1000 + int(ms.ljust(3, "0")[:3])


def fmt_ts(ms: float, with_ms: bool = False) -> str:
    total = max(0, int(ms // 1000))
    base = f"{total // 3600:02d}:{total % 3600 // 60:02d}:{total % 60:02d}"
    return f"{base}.{int(ms % 1000):03d}" if with_ms else base


def parse_cues(path: Path) -> list[tuple[int, int, str]]:
    """Return (startMs, endMs, text) cues from .srt/.vtt or Caption[] JSON."""
    raw = path.read_text(encoding="utf-8-sig", errors="replace")
    if path.suffix.lower() == ".json":
        data = json.loads(raw)
        items = data.get("captions", data) if isinstance(data, dict) else data
        return [
            (int(c["startMs"]), int(c["endMs"]), str(c["text"]))
            for c in items
            if isinstance(c, dict) and {"startMs", "endMs", "text"} <= c.keys()
        ]
    cues: list[tuple[int, int, str]] = []
    for block in re.split(r"\r?\n\s*\r?\n", raw):
        lines = [l for l in block.splitlines() if l.strip()]
        for idx, line in enumerate(lines):
            m = TIME_RE.search(line)
            if m:
                g = m.groups()
                text = " ".join(lines[idx + 1:])
                cues.append((to_ms(*g[0:4]), to_ms(*g[4:8]), text))
                break
    return cues


def clean(text: str) -> str:
    return " ".join(html.unescape(TAG_RE.sub("", text)).replace("&nbsp;", " ").split())


def build_words(cues: list[tuple[int, int, str]]) -> list[dict]:
    """Merge cues into one word stream; rolling auto-sub duplicates are removed via suffix/prefix overlap."""
    # Rolling auto-subs keep a line on screen until it scrolls away: a cue's words are spoken between its own
    # start and the next cue's start, not until its (much later) end.
    cues = sorted(cues, key=lambda c: c[0])
    spoken = [
        (start, min(end, nxt[0]) if nxt and nxt[0] > start else end, text)
        for (start, end, text), nxt in zip(cues, [*cues[1:], None])
    ]
    words: list[dict] = []
    for start, end, text in spoken:
        tokens = clean(text).split()
        if not tokens:
            continue
        keys = [t.lower().strip(".,!?…\"'") for t in tokens]
        stream_keys = [w["key"] for w in words[-60:]]
        overlap = 0
        for k in range(min(len(keys), len(stream_keys)), 0, -1):
            if stream_keys[-k:] == keys[:k]:
                overlap = k
                break
        new = tokens[overlap:]
        if not new:
            continue
        # Rolling cues overlap the previous ones: start after the stream so far, but never past the cue's own
        # end, or every overlapping cue pushes the stream later and timestamps drift by minutes.
        room = min(end - start, 80 * len(new))
        seg_start = start if not words else max(start, min(words[-1]["end"], end - room))
        step = max(1, end - seg_start) / len(new)
        for i, tok in enumerate(new):
            words.append({
                "text": tok,
                "key": tok.lower().strip(".,!?…\"'"),
                "start": seg_start + i * step,
                "end": seg_start + (i + 1) * step,
            })
    return words


def build_units(words: list[dict], max_words: int = 25, pause_ms: int = 450) -> tuple[list[dict], bool]:
    """Sentence units; falls back to pause/length cuts when the transcript has little punctuation."""
    terminals = sum(1 for w in words if TERMINAL_RE.search(w["text"]))
    punctuated = terminals >= max(3, len(words) // 45)
    units: list[dict] = []
    current: list[dict] = []

    def flush(terminal: bool) -> None:
        if current:
            units.append({
                "start": current[0]["start"],
                "end": current[-1]["end"],
                "words": list(current),
                "text": " ".join(w["text"] for w in current),
                "terminal": terminal,
            })
            current.clear()

    for idx, word in enumerate(words):
        if BRACKET_RE.fullmatch(word["text"]):
            word = {**word, "noise": True}
        current.append(word)
        nxt = words[idx + 1] if idx + 1 < len(words) else None
        if punctuated and TERMINAL_RE.search(word["text"]):
            flush(True)
        elif nxt is not None and nxt["start"] - word["end"] >= pause_ms:
            flush(not punctuated)
        elif len(current) >= (max_words * 2 if punctuated else max_words):
            flush(False)
    flush(True)
    return units, punctuated


def lexicon_hits(text_lower: str, lexicon: set[str] | tuple[str, ...]) -> int:
    hits = 0
    for term in lexicon:
        if " " in term:
            hits += text_lower.count(term)
        else:
            hits += len(re.findall(rf"(?<![\w-]){re.escape(term)}(?![\w-])", text_lower))
    return hits


def score_window(units: list[dict], punctuated: bool) -> dict:
    text = " ".join(u["text"] for u in units)
    lower = text.lower()
    words = [w for u in units for w in u["words"]]
    duration = (units[-1]["end"] - units[0]["start"]) / 1000
    first = units[0]["text"].lower()
    first_words = first.split()
    tail_start = int(len(units) * 0.6)
    tail = " ".join(u["text"] for u in units[tail_start:]).lower()

    hook = 0
    hook += 10 if "?" in units[0]["text"] else 0
    hook += 8 if NUMBER_RE.search(first) else 0
    hook += min(12, 4 * lexicon_hits(first, HOOK_WORDS))
    hook += 6 if any(first.startswith(o) or f" {o}" in first[:40] for o in STORY_OPENERS) else 0
    hook += 4 if lexicon_hits(first, YOU_WORDS) else 0
    hook = min(30, hook)

    payoff = min(10, 5 * lexicon_hits(lower, CONTRAST_WORDS)) + min(15, 6 * lexicon_hits(tail, PAYOFF_WORDS))
    payoff = min(25, payoff)

    standalone = 25
    opener = first_words[0].strip(",.") if first_words else ""
    if opener in OPENING_DEPENDENT:
        standalone -= 12
    if any(ref in lower for ref in BACKREFERENCE):
        standalone -= 6
    if punctuated and not units[-1]["terminal"]:
        standalone -= 8
    standalone = max(0, standalone)

    share = (
        min(6, 3 * lexicon_hits(lower, YOU_WORDS))
        + min(8, 4 * len(NUMBER_RE.findall(lower)))
        + (6 if any(t in lower for t in LAUGH_TOKENS) else 0)
        + min(6, 3 * lexicon_hits(lower, SHARE_WORDS))
    )
    share = min(20, share)

    penalty = 0
    speech_words = [w for w in words if not w.get("noise")]
    wps = len(speech_words) / max(1.0, duration)
    if wps < 1.3:
        penalty += 10
    noise_ratio = sum(1 for t in NOISE_TOKENS if t in lower) / max(1, len(units))
    if noise_ratio > 0.3:
        penalty += 10
    if not 35 <= duration <= 55:
        penalty += 3

    total = max(0, min(100, hook + payoff + standalone + share - penalty))
    return {
        "score": total,
        "signals": {"hook": hook, "payoff": payoff, "standalone": standalone, "share": share, "penalty": penalty},
        "wordsPerSec": round(wps, 2),
        "durationSec": round(duration, 1),
        "text": text,
    }


def candidate_windows(units: list[dict], punctuated: bool, min_sec: float, max_sec: float) -> list[dict]:
    windows = []
    for i in range(len(units)):
        for j in range(i, len(units)):
            dur = (units[j]["end"] - units[i]["start"]) / 1000
            if dur > max_sec:
                break
            if dur < min_sec:
                continue
            if punctuated and not units[j]["terminal"]:
                continue
            scored = score_window(units[i:j + 1], punctuated)
            scored.update({"startMs": units[i]["start"], "endMs": units[j]["end"]})
            windows.append(scored)
    return windows


def parse_clock(value: str) -> float:
    """'HH:MM:SS(.mmm)', 'MM:SS' or plain seconds -> milliseconds."""
    secs = 0.0
    for part in value.strip().split(":"):
        secs = secs * 60 + float(part)
    return secs * 1000


def parse_range(value: str) -> tuple[float, float]:
    start, sep, end = value.partition("-")
    try:
        lo, hi = parse_clock(start), parse_clock(end)
    except ValueError:
        lo, hi = 0.0, -1.0
    if not sep or hi <= lo:
        raise argparse.ArgumentTypeError(f"expected START-END like 00:14:22-00:15:14, got {value!r}")
    return lo, hi


def pick_top(windows: list[dict], top: int) -> list[dict]:
    chosen: list[dict] = []
    for w in sorted(windows, key=lambda x: (-x["score"], x["startMs"])):
        if all(w["endMs"] <= c["startMs"] or w["startMs"] >= c["endMs"] for c in chosen):
            chosen.append(w)
        if len(chosen) == top:
            break
    return chosen


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Zero-token highlight pre-filter: rank sentence-aligned 30-65s windows of a long transcript so the agent scores only a shortlist."
    )
    parser.add_argument("transcript", type=Path, help="Transcript .srt / .vtt (YouTube auto-subs OK) or Caption[] .json")
    parser.add_argument("--top", type=int, default=8, help="Number of non-overlapping candidates (default: 8)")
    parser.add_argument("--min-sec", type=float, default=30.0, help="Minimum clip length in seconds (default: 30)")
    parser.add_argument("--max-sec", type=float, default=65.0, help="Maximum clip length in seconds (default: 65)")
    parser.add_argument("--pad-sec", type=float, default=0.4, help="Padding added around each --section (default: 0.4)")
    parser.add_argument("--out", type=Path, help="Write the shortlist JSON here (e.g. src/data/highlight-candidates.json)")
    parser.add_argument("--no-text", action="store_true", help="Print only the ranked table, not each window's text")
    parser.add_argument("--exclude", type=parse_range, action="append", default=[], metavar="START-END",
                        help="Skip windows overlapping this already-clipped range (repeatable)")
    args = parser.parse_args()

    if args.top < 1:
        parser.error("--top must be >= 1")
    if not 0 < args.min_sec < args.max_sec:
        parser.error("need 0 < --min-sec < --max-sec")
    if not args.transcript.is_file():
        print(f"ERROR: transcript not found: {args.transcript}", file=sys.stderr)
        return 1

    try:
        cues = parse_cues(args.transcript)
    except (json.JSONDecodeError, KeyError, ValueError) as exc:
        print(f"ERROR: cannot parse {args.transcript}: {exc}", file=sys.stderr)
        return 1
    words = build_words(cues)
    if not words:
        print(f"ERROR: no subtitle text found in {args.transcript}", file=sys.stderr)
        return 1
    units, punctuated = build_units(words)
    windows = candidate_windows(units, punctuated, args.min_sec, args.max_sec)
    if not windows:
        span = (words[-1]["end"] - words[0]["start"]) / 1000
        print(f"ERROR: no {args.min_sec:g}-{args.max_sec:g}s window fits a {span:.0f}s transcript", file=sys.stderr)
        return 1

    if args.exclude:
        kept = [w for w in windows if all(w["endMs"] <= lo or w["startMs"] >= hi for lo, hi in args.exclude)]
        print(f"excluded {len(windows) - len(kept)} windows overlapping {len(args.exclude)} already-clipped range(s)")
        windows = kept
        if not windows:
            print("ERROR: every window overlaps an excluded range", file=sys.stderr)
            return 1

    chosen = pick_top(windows, args.top)
    pad = args.pad_sec * 1000
    shortlist = []
    for rank, w in enumerate(chosen, start=1):
        start = max(0.0, w["startMs"] - pad)
        end = w["endMs"] + pad
        shortlist.append({
            "rank": rank,
            "prefilterScore": w["score"],
            "section": f"{fmt_ts(math.floor(start / 1000) * 1000)}-{fmt_ts(math.ceil(end / 1000) * 1000)}",
            "startTime": fmt_ts(w["startMs"], with_ms=True),
            "endTime": fmt_ts(w["endMs"], with_ms=True),
            "durationSec": w["durationSec"],
            "signals": w["signals"],
            "wordsPerSec": w["wordsPerSec"],
            "text": w["text"],
        })

    if args.out:
        args.out.parent.mkdir(parents=True, exist_ok=True)
        args.out.write_text(json.dumps(shortlist, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    total_words = len(words)
    shown_words = sum(len(c["text"].split()) for c in shortlist)
    mode = "sentences" if punctuated else "pause/length units (little punctuation)"
    print(f"{len(cues)} cues -> {total_words} words, {len(units)} {mode}, {len(windows)} windows scored")
    print("rank score  section              dur   hook payoff stand share")
    for c in shortlist:
        s = c["signals"]
        print(
            f"#{c['rank']:<3} {c['prefilterScore']:>4}  {c['section']:<19} {c['durationSec']:>4.0f}s"
            f"  {s['hook']:>4} {s['payoff']:>6} {s['standalone']:>5} {s['share']:>5}"
        )
    if not args.no_text:
        for c in shortlist:
            print(f"\n#{c['rank']} {c['section']}\n{c['text']}")
    if not args.no_text:
        print(f"\nShortlist: {shown_words} of {total_words} words ({100 * shown_words / max(1, total_words):.0f}%).")
    if args.out:
        print(f"Saved: {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
