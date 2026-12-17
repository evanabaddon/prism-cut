#!/usr/bin/env python3
"""
Filler-word filter, keyword/number auto-highlighter & SRT exporter for Prism Cut.

Accepts a Remotion Caption[] JSON file, detects Indonesian & English filler
words (uh, umm, eee, anu, etc.) for optional removal/cut exclusion, highlights
numbers/currencies/multipliers/custom keywords for accent styling & SFX hits,
and optionally exports clean .srt subtitles.
"""

import argparse
import json
import re
import sys
from pathlib import Path

DEFAULT_FILLERS_EN = {
    "um",
    "umm",
    "uh",
    "uhh",
    "uhm",
    "erm",
    "hmm",
    "mm",
    "mhm",
    "er",
}

DEFAULT_FILLERS_ID = {
    "ee",
    "eee",
    "eeee",
    "eh",
    "ehh",
    "anu",
    "em",
    "emm",
    "hmm",
    "umm",
    "uh",
    "aaa",
}

NUMBER_OR_METRIC_RE = re.compile(
    r"^(?:rp\.?|usd|\$|€|£)?\d[\d.,]*(?:%|x|k|m|b|jt|rb|juta|ribu)?$",
    re.IGNORECASE,
)


def clean_token(text: str) -> str:
    return re.sub(r"^[^\w$€£]+|[^\w%]+$", "", text.strip().lower())


def join_hyphen_parts(captions: list[dict]) -> list[dict]:
    """Whisper splits reduplication and compounds as "minum -minum" / "high -rate"; glue each "-part" back onto the
    word before it so a caption page never starts with a stray "-minum". A lone "%" after a number joins it too."""
    joined: list[dict] = []
    for item in captions:
        text = str(item.get("text", ""))
        prev = joined[-1] if joined else None
        hyphen = re.match(r"-\w", text.strip()) and not re.search(r"[.,!?…:;]$", prev["text"].strip()) if prev else False
        percent = re.fullmatch(r"%[.,!?…:;]*", text.strip()) and re.search(r"\d$", prev["text"].strip()) if prev else False
        if hyphen or percent:
            prev["text"] = prev["text"].rstrip() + text.strip()
            prev["endMs"] = max(prev.get("endMs", 0), item.get("endMs", 0))
            if "timestampMs" in prev:
                prev["timestampMs"] = (prev.get("startMs", 0) + prev["endMs"]) / 2
            if prev.get("confidence") is not None and item.get("confidence") is not None:
                prev["confidence"] = min(prev["confidence"], item["confidence"])
            continue
        joined.append(dict(item))
    return joined


def format_srt_time(ms: int) -> str:
    ms = max(0, int(ms))
    hours = ms // 3_600_000
    rem = ms % 3_600_000
    minutes = rem // 60_000
    rem %= 60_000
    seconds = rem // 1000
    millis = rem % 1000
    return f"{hours:02d}:{minutes:02d}:{seconds:02d},{millis:03d}"


def export_srt(captions: list[dict], out_path: Path, words_per_cue: int = 4) -> None:
    lines: list[str] = []
    cue_idx = 1
    for i in range(0, len(captions), words_per_cue):
        chunk = captions[i : i + words_per_cue]
        if not chunk:
            continue
        start = format_srt_time(chunk[0]["startMs"])
        end = format_srt_time(chunk[-1]["endMs"])
        text = "".join(c["text"] for c in chunk).strip()
        if not text:
            continue
        lines.append(f"{cue_idx}\n{start} --> {end}\n{text}\n")
        cue_idx += 1

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text("\n".join(lines), encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Clean filler words, tag highlight keywords, and export SRT from Remotion Caption[] JSON."
    )
    parser.add_argument("input", type=Path, help="Input Remotion Caption[] JSON file")
    parser.add_argument(
        "--out",
        type=Path,
        required=True,
        help="Output enriched JSON file path",
    )
    parser.add_argument(
        "--lang",
        choices=["id", "en", "both"],
        default="both",
        help="Filler-word dictionary language (default: both)",
    )
    parser.add_argument(
        "--extra-fillers",
        type=str,
        default="",
        help="Comma-separated additional filler words to flag",
    )
    parser.add_argument(
        "--keywords",
        type=str,
        default="",
        help="Comma-separated power keywords to force-highlight",
    )
    parser.add_argument(
        "--keep-fillers",
        action="store_true",
        help="Flag filler words without removing them from output captions",
    )
    parser.add_argument(
        "--export-srt",
        type=Path,
        default=None,
        help="Optional path to export clean .srt subtitles",
    )
    parser.add_argument(
        "--words-per-cue",
        type=int,
        default=4,
        help="Words per SRT subtitle cue (default: 4)",
    )
    args = parser.parse_args()

    if not args.input.exists():
        print(f"Error: file not found: {args.input}", file=sys.stderr)
        return 1

    raw_captions = json.loads(args.input.read_text(encoding="utf-8"))
    if not isinstance(raw_captions, list):
        print("Error: input JSON must be an array of Remotion Caption objects.", file=sys.stderr)
        return 1

    raw_captions = join_hyphen_parts(raw_captions)
    fillers = set()
    if args.lang in ("en", "both"):
        fillers |= DEFAULT_FILLERS_EN
    if args.lang in ("id", "both"):
        fillers |= DEFAULT_FILLERS_ID
    if args.extra_fillers.strip():
        fillers |= {w.strip().lower() for w in args.extra_fillers.split(",") if w.strip()}

    custom_keywords = {
        w.strip().lower() for w in args.keywords.split(",") if w.strip()
    }

    processed: list[dict] = []
    removed_fillers: list[dict] = []
    emphasis_cues: list[dict] = []

    for item in raw_captions:
        token = clean_token(item.get("text", ""))
        is_filler = token in fillers
        is_metric = bool(NUMBER_OR_METRIC_RE.match(token))
        is_keyword = token in custom_keywords
        is_emphasis = (not is_filler) and (is_metric or is_keyword)

        if is_filler:
            removed_fillers.append(
                {
                    "text": item.get("text", "").strip(),
                    "startMs": item.get("startMs", 0),
                    "endMs": item.get("endMs", 0),
                }
            )
            if not args.keep_fillers:
                continue

        enriched = dict(item)
        if is_emphasis:
            enriched["emphasis"] = True
            emphasis_cues.append(
                {
                    "text": item.get("text", "").strip(),
                    "startMs": item.get("startMs", 0),
                    "reason": "metric" if is_metric else "keyword",
                    "suggestedSfx": "ding.wav" if is_metric else "pop.wav",
                }
            )
        if is_filler and args.keep_fillers:
            enriched["isFiller"] = True

        processed.append(enriched)

    output_payload = {
        "summary": {
            "inputCount": len(raw_captions),
            "outputCount": len(processed),
            "fillerCount": len(removed_fillers),
            "emphasisCount": len(emphasis_cues),
        },
        "fillerCutExclusions": removed_fillers,
        "emphasisSfxCues": emphasis_cues,
        "captions": processed,
    }

    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(output_payload, indent=2) + "\n", encoding="utf-8")

    if args.export_srt:
        export_srt(processed, args.export_srt, words_per_cue=args.words_per_cue)

    print(
        f"Processed {len(raw_captions)} words -> {len(processed)} kept "
        f"({len(removed_fillers)} fillers flagged, {len(emphasis_cues)} emphasis highlights) -> {args.out}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
