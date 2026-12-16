#!/usr/bin/env python3
"""
Exact Timeline Sync & Word-Anchored 3D/Visual Cue Mapper for Prism Cut Podcasts.

Solves podcast subtitle, visual overlay, and 3D insert desync caused by:
  1. Silence jump cuts (`detect_cuts.py`) shifting edited time vs source time.
  2. Overlapping <TransitionSeries> transitions shortening the edited timeline.
  3. Hardcoded/guessed frame numbers for Hybrid3DStage, BarChart3D, or CalloutCards.
  4. Audio/video stream start_time or duration drift.

Takes source-clip word captions (transcribed from the final CFR `raw-clean.mp4`) +
optional `cuts.json` + optional `--anchor "cueId:spoken phrase:durationSec"` rules,
and outputs a single frame-accurate `timeline-synced.json` + matching edited `.srt`!

Usage:
    python scripts/sync_timeline.py src/data/captions.json \
      --cuts src/data/cuts.json \
      --fps 30 \
      --transition-frames 0 \
      --anchor "chart_diet:turun 15:4.5" \
      --anchor "callout_lari:3 kilometer:3.5" \
      --video public/raw-clean.mp4 \
      --out src/data/timeline-synced.json \
      --export-srt out/subtitles.srt
"""

import argparse
import json
import math
import re
import subprocess
import sys
from pathlib import Path


def norm_word(w: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", w.lower())


def format_srt_time(ms: int) -> str:
    ms = max(0, int(round(ms)))
    h = ms // 3_600_000
    rem = ms % 3_600_000
    m = rem // 60_000
    rem %= 60_000
    s = rem // 1000
    millis = rem % 1000
    return f"{h:02d}:{m:02d}:{s:02d},{millis:03d}"


def probe_sync_health(video_path: Path) -> dict:
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-print_format",
        "json",
        "-show_format",
        "-show_streams",
        str(video_path),
    ]
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if proc.returncode != 0:
        return {"error": proc.stderr.strip()}

    data = json.loads(proc.stdout)
    v_start = a_start = 0.0
    v_dur = a_dur = float(data.get("format", {}).get("duration", 0.0))
    v_fps = 30.0
    v_r_fps = ""
    v_avg_fps = ""

    for s in data.get("streams", []):
        ct = s.get("codec_type")
        if ct == "video":
            v_start = float(s.get("start_time") or 0.0)
            if s.get("duration"):
                v_dur = float(s["duration"])
            v_r_fps = s.get("r_frame_rate", "30/1")
            v_avg_fps = s.get("avg_frame_rate", v_r_fps)
            if "/" in v_avg_fps:
                n, d = v_avg_fps.split("/", 1)
                if float(d) > 0:
                    v_fps = float(n) / float(d)
        elif ct == "audio":
            a_start = float(s.get("start_time") or 0.0)
            if s.get("duration"):
                a_dur = float(s["duration"])

    av_start_diff_ms = round(abs(v_start - a_start) * 1000, 1)
    av_dur_diff_ms = round(abs(v_dur - a_dur) * 1000, 1)
    is_vfr = v_r_fps != v_avg_fps

    warnings = []
    if abs(v_start) > 0.05 or abs(a_start) > 0.05:
        warnings.append(
            f"Non-zero stream start_time (video={v_start:.3f}s, audio={a_start:.3f}s). Re-normalize with smart_crop.py or ffmpeg setpts=PTS-STARTPTS."
        )
    if av_start_diff_ms > 40:
        warnings.append(f"A/V start offset is {av_start_diff_ms}ms (>40ms).")
    if is_vfr:
        warnings.append(f"Variable frame rate detected (r={v_r_fps} vs avg={v_avg_fps}). Convert to 30fps CFR.")

    return {
        "videoStartSec": round(v_start, 4),
        "audioStartSec": round(a_start, 4),
        "videoDurationSec": round(v_dur, 4),
        "audioDurationSec": round(a_dur, 4),
        "avgFps": round(v_fps, 3),
        "isVfr": is_vfr,
        "avStartDiffMs": av_start_diff_ms,
        "avDurationDiffMs": av_dur_diff_ms,
        "warnings": warnings,
    }


def load_captions(path: Path) -> list[dict]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(raw, dict) and "captions" in raw:
        raw = raw["captions"]
    if not isinstance(raw, list):
        raise ValueError("Captions JSON must be a list or contain a 'captions' array.")
    return raw


def build_timeline_segments(
    cuts_path: Path | None,
    captions: list[dict],
    video_duration_sec: float | None,
    fps: int,
    transition_frames: int,
    intro_frames: int = 0,
    teaser_ms: tuple[float, float] | None = None,
) -> tuple[list[dict], int]:
    if cuts_path and cuts_path.exists():
        cuts_data = json.loads(cuts_path.read_text(encoding="utf-8"))
        raw_segs = cuts_data.get("segments", [])
    else:
        max_ms = max((c.get("endMs", 0) for c in captions), default=0)
        dur_sec = video_duration_sec if video_duration_sec and video_duration_sec > 0 else (max_ms / 1000.0)
        dur_frames = max(1, int(math.ceil(dur_sec * fps)))
        raw_segs = [
            {
                "index": 0,
                "startSec": 0.0,
                "endSec": round(dur_sec, 4),
                "trimBeforeFrames": 0,
                "durationInFrames": dur_frames,
                "punchZoom": False,
            }
        ]

    if teaser_ms:
        start_frame = int(round(teaser_ms[0] / 1000.0 * fps))
        end_frame = int(round(teaser_ms[1] / 1000.0 * fps))
        raw_segs = [
            {"trimBeforeFrames": start_frame, "durationInFrames": max(1, end_frame - start_frame), "teaser": True},
            *raw_segs,
        ]

    mapped: list[dict] = []
    edited_cursor_frame = max(0, int(intro_frames))
    for idx, seg in enumerate(raw_segs):
        trim_before = int(seg.get("trimBeforeFrames", round(float(seg.get("startSec", 0.0)) * fps)))
        dur_frames = int(seg.get("durationInFrames", max(1, round((float(seg.get("endSec", 0.0)) - float(seg.get("startSec", 0.0))) * fps))))
        src_start_ms = (trim_before / fps) * 1000.0
        src_end_ms = ((trim_before + dur_frames) / fps) * 1000.0

        # Account for TransitionSeries overlap if transitions are used
        overlap = transition_frames if idx > 0 else 0
        edited_start_frame = max(intro_frames, edited_cursor_frame - overlap)
        edited_end_frame = edited_start_frame + dur_frames

        mapped.append(
            {
                "index": idx,
                "trimBeforeFrames": trim_before,
                "durationInFrames": dur_frames,
                "sourceStartMs": round(src_start_ms, 2),
                "sourceEndMs": round(src_end_ms, 2),
                "editedStartFrame": edited_start_frame,
                "editedEndFrame": edited_end_frame,
                "editedStartMs": round((edited_start_frame / fps) * 1000.0, 2),
                "editedEndMs": round((edited_end_frame / fps) * 1000.0, 2),
                "punchZoom": bool(seg.get("punchZoom", False)),
            }
        )
        if seg.get("teaser"):
            mapped[-1]["teaser"] = True
        edited_cursor_frame = edited_end_frame

    total_frames = mapped[-1]["editedEndFrame"] if mapped else max(0, int(intro_frames))
    return mapped, total_frames


def map_source_ms_to_edited_ms(
    src_ms: float, segments: list[dict]
) -> tuple[float | None, int | None]:
    """Map a source timestamp (ms) into the exact edited timeline (ms)."""
    for seg in segments:
        if seg["sourceStartMs"] - 60 <= src_ms <= seg["sourceEndMs"] + 60:
            clamped = max(seg["sourceStartMs"], min(seg["sourceEndMs"], src_ms))
            offset = clamped - seg["sourceStartMs"]
            return (seg["editedStartMs"] + offset, seg["index"])
    return (None, None)


def remap_captions(captions: list[dict], segments: list[dict], fps: int) -> list[dict]:
    synced: list[dict] = []
    for cap in captions:
        src_start = float(cap.get("startMs", 0))
        src_end = float(cap.get("endMs", src_start + 120))
        mid = (src_start + src_end) * 0.5

        ed_start, seg_idx = map_source_ms_to_edited_ms(src_start, segments)
        if ed_start is None:
            ed_mid, seg_idx = map_source_ms_to_edited_ms(mid, segments)
            if ed_mid is None:
                continue  # Word fell inside a cut silence gap
            ed_start = max(0.0, ed_mid - (src_end - src_start) * 0.5)

        seg = next(sg for sg in segments if sg["index"] == seg_idx)
        word_dur = max(60.0, src_end - src_start)
        ed_end = min(seg["editedEndMs"], ed_start + word_dur)
        if ed_end <= ed_start:
            ed_end = ed_start + 60.0

        item = dict(cap)
        item["sourceStartMs"] = int(round(src_start))
        item["sourceEndMs"] = int(round(src_end))
        item["startMs"] = int(round(ed_start))
        item["endMs"] = int(round(ed_end))
        item["startFrame"] = int(round((ed_start / 1000.0) * fps))
        item["endFrame"] = int(round((ed_end / 1000.0) * fps))
        item["segmentIndex"] = seg_idx
        synced.append(item)

    # Guarantee monotonic non-decreasing timestamps
    synced.sort(key=lambda c: (c["startMs"], c["endMs"]))
    return synced


def resolve_word_anchors(
    anchors: list[str],
    synced_captions: list[dict],
    total_frames: int,
    fps: int,
    lead_sec: float = 0.15,
) -> list[dict]:
    """
    Resolve `--anchor "id:spoken phrase:durationSec"` directly against the
    edited-timeline captions so 3D charts, Hybrid3DStage dock windows, and
    callout cards appear on the EXACT frame the phrase is spoken!
    """
    tokens = [norm_word(c.get("text", "")) for c in synced_captions]
    cues: list[dict] = []

    for spec in anchors:
        parts = spec.split(":")
        if len(parts) < 2:
            raise ValueError(f"Invalid --anchor '{spec}'. Expected 'id:phrase[:durationSec]'.")
        cue_id = parts[0].strip()
        phrase = parts[1].strip()
        dur_sec = float(parts[2]) if len(parts) >= 3 and parts[2].strip() else 4.0

        phrase_tokens = [norm_word(w) for w in phrase.split() if norm_word(w)]
        if not phrase_tokens:
            continue

        matched_idx: int | None = None
        plen = len(phrase_tokens)
        for i in range(len(tokens) - plen + 1):
            window = tokens[i : i + plen]
            if all(pt in wt or wt in pt for pt, wt in zip(phrase_tokens, window) if wt):
                matched_idx = i
                break

        if matched_idx is None:
            cues.append(
                {
                    "id": cue_id,
                    "phrase": phrase,
                    "matched": False,
                    "warning": f"Phrase '{phrase}' not found in edited captions.",
                }
            )
            continue

        word = synced_captions[matched_idx]
        lead_frames = int(round(lead_sec * fps))
        start_frame = max(0, word["startFrame"] - lead_frames)
        dur_frames = max(15, int(round(dur_sec * fps)))
        end_frame = min(total_frames, start_frame + dur_frames)

        cues.append(
            {
                "id": cue_id,
                "phrase": phrase,
                "matched": True,
                "matchedWord": word.get("text", "").strip(),
                "spokenAtMs": word["startMs"],
                "startFrame": start_frame,
                "endFrame": end_frame,
                "durationInFrames": max(1, end_frame - start_frame),
            }
        )

    return cues


def export_srt(captions: list[dict], out_path: Path, words_per_cue: int = 4) -> None:
    lines: list[str] = []
    cue_idx = 1
    for i in range(0, len(captions), words_per_cue):
        chunk = captions[i : i + words_per_cue]
        if not chunk:
            continue
        start = format_srt_time(chunk[0]["startMs"])
        end = format_srt_time(chunk[-1]["endMs"])
        text = " ".join(c.get("text", "").strip() for c in chunk if c.get("text", "").strip())
        if not text:
            continue
        lines.append(f"{cue_idx}\n{start} --> {end}\n{text}\n")
        cue_idx += 1
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text("\n".join(lines), encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Remap captions, SRT, and word-anchored 3D/visual cues onto the exact edited Remotion timeline."
    )
    parser.add_argument("captions", type=Path, help="Source Caption[] JSON (transcribed from final CFR raw-clean.mp4)")
    parser.add_argument("--cuts", type=Path, default=None, help="Optional cuts.json from detect_cuts.py")
    parser.add_argument("--video", type=Path, default=None, help="Optional final CFR MP4 to verify A/V sync health")
    parser.add_argument("--fps", type=int, default=30, help="Remotion composition FPS (default: 30)")
    parser.add_argument(
        "--transition-frames",
        type=int,
        default=0,
        help="Overlap frames per <TransitionSeries.Transition> (default: 0 for hard jump cuts)",
    )
    parser.add_argument(
        "--intro-frames",
        type=int,
        default=0,
        help="Optional cold-open intro frames to offset the main clip (default: 0 = no cold open)",
    )
    parser.add_argument(
        "--intro-json",
        type=Path,
        default=None,
        help="Optional hook-tts.json from generate_hook_tts.py (auto-sets intro frames & prepends hook captions)",
    )
    parser.add_argument(
        "--teaser",
        default=None,
        help="Cold-open teaser 'START_MS-END_MS' of the source video: that line plays first, then the clip from the top",
    )
    parser.add_argument(
        "--anchor",
        action="append",
        default=[],
        help="Word-anchored visual/3D cue in format 'id:spoken phrase:durationSec' (repeatable)",
    )
    parser.add_argument(
        "--anchor-lead",
        type=float,
        default=0.15,
        help="Seconds to enter a 3D/callout cue slightly before the anchored word (default: 0.15)",
    )
    parser.add_argument("--out", type=Path, required=True, help="Output synced timeline JSON path")
    parser.add_argument("--export-srt", type=Path, default=None, help="Optional edited-timeline .srt export")
    parser.add_argument("--words-per-cue", type=int, default=4, help="Words per SRT cue (default: 4)")
    args = parser.parse_args()

    if not args.captions.exists():
        print(f"Error: captions file not found: {args.captions}", file=sys.stderr)
        return 1

    captions = load_captions(args.captions)
    video_health = probe_sync_health(args.video) if (args.video and args.video.exists()) else None
    vid_dur = video_health.get("videoDurationSec") if isinstance(video_health, dict) else None

    intro_frames = max(0, int(args.intro_frames))
    hook_meta = None
    hook_captions: list[dict] = []
    if args.intro_json and args.intro_json.exists():
        hook_meta = json.loads(args.intro_json.read_text(encoding="utf-8"))
        intro_frames = int(hook_meta.get("durationInFrames", intro_frames))
        for w in hook_meta.get("words", []):
            s_ms = int(round(float(w.get("startMs", 0))))
            e_ms = int(round(float(w.get("endMs", s_ms + 120))))
            hook_captions.append(
                {
                    "text": w.get("text", ""),
                    "startMs": s_ms,
                    "endMs": e_ms,
                    "startFrame": int(round((s_ms / 1000.0) * args.fps)),
                    "endFrame": int(round((e_ms / 1000.0) * args.fps)),
                    "isHook": True,
                }
            )

    teaser_ms = None
    if args.teaser:
        try:
            teaser_ms = tuple(float(v) for v in args.teaser.split("-", 1))
        except ValueError:
            teaser_ms = None
        if teaser_ms is None or len(teaser_ms) != 2 or not 0 <= teaser_ms[0] < teaser_ms[1]:
            print(f"Error: --teaser must be START_MS-END_MS, got {args.teaser!r}", file=sys.stderr)
            return 1

    segments, total_frames = build_timeline_segments(
        args.cuts, captions, vid_dur, args.fps, args.transition_frames, intro_frames=intro_frames, teaser_ms=teaser_ms
    )
    body = [seg for seg in segments if not seg.get("teaser")]
    main_synced_captions = remap_captions(captions, body, args.fps)
    teaser_captions: list[dict] = []
    if teaser_ms:
        teaser_seg = [seg for seg in segments if seg.get("teaser")]
        inside = [c for c in captions if teaser_ms[0] - 60 <= float(c.get("startMs", 0)) < teaser_ms[1]]
        teaser_captions = [{**c, "teaser": True} for c in remap_captions(inside, teaser_seg, args.fps)]
    # Resolve 3D/visual anchors against main podcast speech (shifted by intro_frames!)
    visual_cues = resolve_word_anchors(
        args.anchor, main_synced_captions, total_frames, args.fps, lead_sec=args.anchor_lead
    )
    all_captions = hook_captions + teaser_captions + main_synced_captions

    payload = {
        "fps": args.fps,
        "transitionFrames": args.transition_frames,
        "introFrames": intro_frames,
        "hookColdOpen": hook_meta,
        "teaser": (
            {"startMs": teaser_ms[0], "endMs": teaser_ms[1], "durationInFrames": segments[0]["durationInFrames"]}
            if teaser_ms else None
        ),
        "totalDurationInFrames": total_frames,
        "totalDurationSec": round(total_frames / args.fps, 3),
        "videoSyncHealth": video_health,
        "segmentCount": len(segments),
        "segments": segments,
        "visualCues": visual_cues,
        "dockWindows": [
            {"id": c["id"], "startFrame": c["startFrame"], "endFrame": c["endFrame"]}
            for c in visual_cues
            if c.get("matched")
        ],
        "captions": all_captions,
    }

    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    if args.export_srt:
        export_srt(all_captions, args.export_srt, words_per_cue=args.words_per_cue)

    matched_count = sum(1 for c in visual_cues if c.get("matched"))
    print(
        f"Synced {len(main_synced_captions)}/{len(captions)} main words (+{len(hook_captions)} hook words, "
        f"+{len(teaser_captions)} teaser words, introOffset={intro_frames}f) "
        f"across {len(segments)} segment(s) ({total_frames} frames @ {args.fps}fps), "
        f"{matched_count}/{len(visual_cues)} visual/3D anchors locked -> {args.out}"
    )
    if video_health and video_health.get("warnings"):
        for w in video_health["warnings"]:
            print(f"SYNC WARNING: {w}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
