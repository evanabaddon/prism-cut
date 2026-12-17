#!/usr/bin/env python3
"""
Smart 16:9 -> 9:16 Active-Speaker Tripod-Locked Reframing & 2-Speaker Podcast Split for Prism Cut.

v2.0 Active-Speaker Tracking Engine:
  - Shot-Boundary Detection: Snaps cleanly on hard camera angle cuts (zero seasick drift across cuts).
  - Multi-Angle Face Detection: Combines frontal + left-profile + right-profile cascades (catches 3/4
    podcast speakers looking sideways, not just people staring straight at the lens).
  - Static Poster Rejection: Filters out wall posters/product portraits using temporal motion energy.
  - Active Speaker Motion Scoring: Measures lower-face (mouth/jaw) + upper-torso gesture energy per
    speaker slot so the camera locks onto WHO IS ACTUALLY TALKING, not the largest silent listener.
  - Tripod-Locked Framing + Hysteresis: Holds rock-steady on the active speaker's median X with a
    minimum hold duration (`--min-hold 2.4s`), switching via a crisp 0.35s S-curve glide (or instant
    snap-cut with `--switch-style cut`) only when another speaker genuinely takes over.
  - Shot-Aware Render: the crop follows the keyframes frame by frame (one ffmpeg pass), and wide two-shots
    switch to a top/bottom split framed on those two faces.
  - Zero-Drift CFR Output: `--out-video` enforces 30fps CFR, `-g 30`, and `PTS=0` timestamp reset.
"""

import argparse
import json
import math
import subprocess
import sys
from pathlib import Path


def run_cmd(cmd: list[str]) -> subprocess.CompletedProcess:
    return subprocess.run(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="replace",
    )


def probe_video(video_path: Path) -> dict:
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
    proc = run_cmd(cmd)
    if proc.returncode != 0:
        raise RuntimeError(f"ffprobe failed: {proc.stderr.strip()}")
    data = json.loads(proc.stdout)
    duration = float(data.get("format", {}).get("duration", 0.0))
    width, height, fps = 1920, 1080, 30.0
    for s in data.get("streams", []):
        if s.get("codec_type") == "video":
            width = int(s.get("width", width))
            height = int(s.get("height", height))
            r = s.get("avg_frame_rate") or s.get("r_frame_rate", "30/1")
            if "/" in r:
                n, d = r.split("/", 1)
                if float(d) > 0:
                    fps = float(n) / float(d)
            break
    return {
        "width": width,
        "height": height,
        "fps": round(fps, 3),
        "durationSec": round(duration, 4),
        "hasAudio": any(st.get("codec_type") == "audio" for st in data.get("streams", [])),
    }


def _box_iou(a: tuple[int, int, int, int], b: tuple[int, int, int, int]) -> float:
    ax1, ay1, aw, ah = a
    bx1, by1, bw, bh = b
    ax2, ay2 = ax1 + aw, ay1 + ah
    bx2, by2 = bx1 + bw, by1 + bh
    ix1, iy1 = max(ax1, bx1), max(ay1, by1)
    ix2, iy2 = min(ax2, bx2), min(ay2, by2)
    inter = max(0, ix2 - ix1) * max(0, iy2 - iy1)
    if inter <= 0:
        return 0.0
    union = aw * ah + bw * bh - inter
    return inter / max(1, union)


def _nms_boxes(boxes: list[tuple[int, int, int, int]], iou_thresh: float = 0.35) -> list[tuple[int, int, int, int]]:
    if not boxes:
        return []
    ordered = sorted(boxes, key=lambda b: b[2] * b[3], reverse=True)
    kept: list[tuple[int, int, int, int]] = []
    for box in ordered:
        if all(_box_iou(box, k) < iou_thresh for k in kept):
            kept.append(box)
    return kept


def _smoothstep(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)


def analyze_faces_opencv(
    video_path: Path,
    sample_fps: float = 5.0,
    min_hold_sec: float = 2.4,
    switch_confirm_sec: float = 0.85,
    switch_style: str = "ease",
    ease_sec: float = 0.35,
    out_width: int = 1080,
    out_height: int = 1920,
) -> dict:
    import cv2  # type: ignore
    import numpy as np  # type: ignore

    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError(f"OpenCV could not open: {video_path}")

    src_w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    src_h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    src_fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    step = max(1, int(round(src_fps / max(1.0, sample_fps))))

    ana_w = 640
    ana_h = max(180, int(round(src_h * (ana_w / max(1, src_w)))))

    hdir = Path(cv2.data.haarcascades)
    frontal_path = hdir / "haarcascade_frontalface_alt2.xml"
    if not frontal_path.exists():
        frontal_path = hdir / "haarcascade_frontalface_default.xml"
    profile_path = hdir / "haarcascade_profileface.xml"

    frontal_det = cv2.CascadeClassifier(str(frontal_path))
    profile_det = cv2.CascadeClassifier(str(profile_path)) if profile_path.exists() else None

    # Pass 1: Sample frames, detect shot boundaries, multi-angle faces, and per-frame motion maps
    samples: list[dict] = []
    prev_gray = None
    prev_hist = None
    frame_idx = 0
    shot_id = 0

    while True:
        ok, frame = cap.read()
        if not ok:
            break
        if frame_idx % step == 0:
            small = cv2.resize(frame, (ana_w, ana_h), interpolation=cv2.INTER_AREA)
            gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
            hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV)
            hist = cv2.calcHist([hsv], [0, 1], None, [24, 16], [0, 180, 0, 256])
            cv2.normalize(hist, hist, 0, 1, cv2.NORM_MINMAX)

            is_cut = False
            if prev_gray is not None and prev_hist is not None:
                corr = float(cv2.compareHist(prev_hist, hist, cv2.HISTCMP_CORREL))
                mean_diff = float(np.mean(cv2.absdiff(prev_gray, gray)))
                if corr < 0.60 or mean_diff > 32.0:
                    is_cut = True
                    shot_id += 1
                motion_map = np.zeros_like(gray) if is_cut else cv2.absdiff(prev_gray, gray)
            else:
                motion_map = np.zeros_like(gray)

            # Detect frontal + left-profile + right-profile (flipped) faces
            raw_boxes: list[tuple[int, int, int, int]] = []
            f_boxes = frontal_det.detectMultiScale(
                gray, scaleFactor=1.12, minNeighbors=4, minSize=(26, 26)
            )
            for (x, y, w, h) in f_boxes:
                raw_boxes.append((int(x), int(y), int(w), int(h)))

            if profile_det is not None:
                p_left = profile_det.detectMultiScale(
                    gray, scaleFactor=1.12, minNeighbors=4, minSize=(26, 26)
                )
                for (x, y, w, h) in p_left:
                    raw_boxes.append((int(x), int(y), int(w), int(h)))

                flipped = cv2.flip(gray, 1)
                p_right = profile_det.detectMultiScale(
                    flipped, scaleFactor=1.12, minNeighbors=4, minSize=(26, 26)
                )
                for (x, y, w, h) in p_right:
                    raw_boxes.append((int(ana_w - x - w), int(y), int(w), int(h)))

            # Filter out wall-poster / table-product elevation zones & deduplicate with NMS
            valid_boxes = []
            for (x, y, w, h) in raw_boxes:
                cy_norm = (y + h * 0.5) / ana_h
                w_norm = w / ana_w
                if 0.14 <= cy_norm <= 0.76 and 0.04 <= w_norm <= 0.45:
                    valid_boxes.append((x, y, w, h))
            faces = _nms_boxes(valid_boxes, iou_thresh=0.32)

            samples.append(
                {
                    "frame": frame_idx,
                    "timeSec": round(frame_idx / src_fps, 3),
                    "shotId": shot_id,
                    "isCut": is_cut,
                    "faces": faces,
                    "motion": motion_map,
                }
            )
            prev_gray = gray
            prev_hist = hist

        frame_idx += 1

    cap.release()
    return plan_shots(
        samples, src_w=src_w, src_h=src_h, src_fps=src_fps, ana_w=ana_w, ana_h=ana_h,
        total_duration=round(frame_idx / src_fps, 3), sample_fps=sample_fps, min_hold_sec=min_hold_sec,
        switch_confirm_sec=switch_confirm_sec, switch_style=switch_style, ease_sec=ease_sec,
        out_width=out_width, out_height=out_height,
    )


def plan_shots(
    samples: list[dict],
    *,
    src_w: int,
    src_h: int,
    src_fps: float,
    ana_w: int,
    ana_h: int,
    total_duration: float,
    sample_fps: float = 5.0,
    min_hold_sec: float = 2.4,
    switch_confirm_sec: float = 0.85,
    switch_style: str = "ease",
    ease_sec: float = 0.35,
    out_width: int = 1080,
    out_height: int = 1920,
) -> dict:
    """Pass 2 over sampled frames (`timeSec`, `shotId`, face boxes in ana_w x ana_h pixels, `motion` map): speaker
    slots per shot, poster rejection, split-or-track layout and tripod-locked keyframes. No OpenCV calls."""
    import numpy as np  # type: ignore

    if not samples:
        return {
            "twoSpeakerRatio": 0.0,
            "recommendedMode": "center",
            "shots": [],
            "keyframes": [{"timeSec": 0.0, "frame": 0, "centerXNorm": 0.5, "cropX": 0, "facesDetected": 0}],
        }

    # Crop-clamping bounds so vertical 9:16 window stays inside 16:9 frame
    crop_w_src = min(src_w, int(round(src_h * (out_width / out_height))))
    half_crop_norm = (crop_w_src * 0.5) / max(1, src_w)
    min_cx = half_crop_norm
    max_cx = 1.0 - half_crop_norm

    def clamp_cx(val: float) -> float:
        return max(min_cx, min(max_cx, val))

    # Group samples by shotId and merge tiny spurious <0.6s blips into previous shot
    shot_groups: list[list[dict]] = []
    for smp in samples:
        if not shot_groups or shot_groups[-1][0]["shotId"] != smp["shotId"]:
            shot_groups.append([smp])
        else:
            shot_groups[-1].append(smp)

    merged_groups: list[list[dict]] = []
    for grp in shot_groups:
        dur = grp[-1]["timeSec"] - grp[0]["timeSec"]
        if merged_groups and dur < 0.6:
            merged_groups[-1].extend(grp)
        else:
            merged_groups.append(grp)
    shot_groups = merged_groups

    # Pass 2: Per-shot speaker slot clustering, poster rejection, active-speaker energy & tripod locking
    keyframes: list[dict] = []
    shots_summary: list[dict] = []
    two_speaker_samples = 0
    total_samples = len(samples)
    last_cx = 0.5

    def emit_kf(t_sec: float, cx_norm: float, faces_count: int, shot_idx: int, speaker_slot: int | None = None):
        cx_c = clamp_cx(cx_norm)
        crop_x = int(round(cx_c * src_w - crop_w_src * 0.5))
        crop_x = max(0, min(max(0, src_w - crop_w_src), crop_x))
        keyframes.append(
            {
                "timeSec": round(max(0.0, t_sec), 3),
                "frame": int(round(max(0.0, t_sec) * src_fps)),
                "centerXNorm": round(cx_c, 4),
                "cropX": crop_x,
                "facesDetected": int(faces_count),
                "shotId": shot_idx,
                "speakerSlot": speaker_slot,
            }
        )

    for s_idx, group in enumerate(shot_groups):
        shot_start = group[0]["timeSec"]
        shot_end = group[-1]["timeSec"]
        shot_dur = max(0.01, shot_end - shot_start)

        # Cluster all face detections in this shot into persistent spatial slots
        slots: list[dict] = []
        for smp in group:
            for (x, y, w, h) in smp["faces"]:
                cx_n = (x + w * 0.5) / ana_w
                cy_n = (y + h * 0.5) / ana_h
                matched_slot = None
                best_dist = 999.0
                for sl in slots:
                    dx = abs(cx_n - sl["meanCx"])
                    dy = abs(cy_n - sl["meanCy"])
                    if dx < 0.105 and dy < 0.14 and dx < best_dist:
                        best_dist = dx
                        matched_slot = sl
                if matched_slot is None:
                    slots.append(
                        {
                            "boxes": [(x, y, w, h)],
                            "cxList": [cx_n],
                            "cyList": [cy_n],
                            "meanCx": cx_n,
                            "meanCy": cy_n,
                        }
                    )
                else:
                    matched_slot["boxes"].append((x, y, w, h))
                    matched_slot["cxList"].append(cx_n)
                    matched_slot["cyList"].append(cy_n)
                    matched_slot["meanCx"] = float(np.median(matched_slot["cxList"]))
                    matched_slot["meanCy"] = float(np.median(matched_slot["cyList"]))

        # Filter out transient noise & static wall posters using ROI motion energy across the shot
        live_slots: list[dict] = []
        min_hits = max(2, int(round(len(group) * 0.08)))
        for sl in slots:
            if len(sl["boxes"]) < min_hits and len(group) >= 6:
                continue
            med_x = int(round(float(np.median([b[0] for b in sl["boxes"]]))))
            med_y = int(round(float(np.median([b[1] for b in sl["boxes"]]))))
            med_w = int(round(float(np.median([b[2] for b in sl["boxes"]]))))
            med_h = int(round(float(np.median([b[3] for b in sl["boxes"]]))))

            # Lower-face mouth/jaw ROI + upper-torso gesture ROI
            m_x1 = max(0, med_x + int(med_w * 0.10))
            m_x2 = min(ana_w, med_x + int(med_w * 0.90))
            m_y1 = max(0, med_y + int(med_h * 0.45))
            m_y2 = min(ana_h, med_y + int(med_h * 1.08))

            g_x1 = max(0, med_x - int(med_w * 0.45))
            g_x2 = min(ana_w, med_x + int(med_w * 1.45))
            g_y1 = max(0, med_y + int(med_h * 1.05))
            g_y2 = min(ana_h, med_y + int(med_h * 2.35))

            raw_energies: list[float] = []
            face_motions: list[float] = []
            for smp in group:
                mm = smp["motion"]
                mouth_e = float(np.mean(mm[m_y1:m_y2, m_x1:m_x2])) if (m_y2 > m_y1 and m_x2 > m_x1) else 0.0
                gest_e = float(np.mean(mm[g_y1:g_y2, g_x1:g_x2])) if (g_y2 > g_y1 and g_x2 > g_x1) else 0.0
                face_motions.append(mouth_e)
                raw_energies.append(mouth_e * 0.65 + gest_e * 0.35)

            mean_mouth = float(np.mean(face_motions)) if face_motions else 0.0
            p90_energy = float(np.percentile(raw_energies, 90)) if raw_energies else 0.0

            # Reject static wall posters (real humans move their head/mouth/hands at least occasionally)
            if p90_energy < 2.2 and mean_mouth < 1.2:
                continue

            # Smooth active-speaker energy over ~0.9s centered window
            win_radius = max(1, int(round(0.45 * sample_fps)))
            smooth_e: list[float] = []
            for i in range(len(raw_energies)):
                lo = max(0, i - win_radius)
                hi = min(len(raw_energies), i + win_radius + 1)
                smooth_e.append(float(np.mean(raw_energies[lo:hi])))

            live_slots.append(
                {
                    "slotId": len(live_slots),
                    "cx": clamp_cx(sl["meanCx"]),
                    "rawCx": round(sl["meanCx"], 4),
                    "rawCy": round(sl["meanCy"], 4),
                    "faceH": med_h / ana_h,
                    "box": [med_x, med_y, med_w, med_h],
                    "hits": len(sl["boxes"]),
                    "meanEnergy": round(float(np.mean(raw_energies)), 3),
                    "smoothEnergy": smooth_e,
                }
            )

        # Only faces detected steadily through the shot can be the speaker: an animated screen or a lamp the cascade
        # mistakes for a face a few times has more motion than a person and would otherwise steal the crop. With no
        # steady face, the most often detected one stays.
        steady = [sl for sl in live_slots if sl["hits"] >= 0.25 * len(group)]
        if live_slots:
            live_slots = steady or [max(live_slots, key=lambda sl: sl["hits"])]
            for slot_id, sl in enumerate(live_slots):
                sl["slotId"] = slot_id

        # A wide two-shot: the two faces detected most steadily through the shot, far apart (a listener sits still,
        # so motion energy only breaks ties). A third slot (a lamp, a cup, a passer-by) no longer hides it, and the
        # split frames those two faces.
        pairs = [
            (a, b) for i, a in enumerate(steady) for b in steady[i + 1:] if abs(a["rawCx"] - b["rawCx"]) >= 0.25
        ]
        pair = max(
            pairs, key=lambda ab: (ab[0]["hits"] + ab[1]["hits"], ab[0]["meanEnergy"] + ab[1]["meanEnergy"]), default=None
        )
        split_pair = None
        if pair is not None:
            two_speaker_samples += len(group)
            left, right = sorted(pair, key=lambda sl: sl["rawCx"])
            split_pair = [
                {"cx": sl["rawCx"], "cy": sl["rawCy"], "faceH": round(sl["faceH"], 4)} for sl in (left, right)
            ]

        if not live_slots:
            # No live human detected in this shot -> hold clean center or previous shot position
            hold_cx = clamp_cx(0.5 if s_idx == 0 else last_cx)
            if keyframes:
                emit_kf(max(0.0, shot_start - 0.005), last_cx, 0, s_idx - 1, None)
            emit_kf(shot_start, hold_cx, 0, s_idx, None)
            emit_kf(shot_end, hold_cx, 0, s_idx, None)
            last_cx = hold_cx
            shots_summary.append(
                {
                    "shotId": s_idx,
                    "startSec": shot_start,
                    "endSec": shot_end,
                    "durationSec": round(shot_dur, 2),
                    "liveSpeakers": 0,
                    "switches": 0,
                    "layout": "track",
                }
            )
            continue

        # Initial active speaker for this shot: highest energy in opening 2.5s (or full shot if short)
        init_n = min(len(group), max(2, int(round(2.5 * sample_fps))))
        active_idx = max(
            range(len(live_slots)),
            key=lambda idx: float(np.mean(live_slots[idx]["smoothEnergy"][:init_n])),
        )
        active_cx = live_slots[active_idx]["cx"]
        last_switch_time = shot_start
        candidate_idx: int | None = None
        candidate_since: float | None = None
        switches_in_shot = 0

        # Instant hard snap at camera shot boundary (zero drunk glide across podcast cuts!)
        if keyframes and abs(active_cx - last_cx) > 0.002:
            emit_kf(max(0.0, shot_start - 0.005), last_cx, len(live_slots), s_idx - 1, None)
        emit_kf(shot_start, active_cx, len(live_slots), s_idx, active_idx)
        last_cx = active_cx

        # Walk through shot with hysteresis & tripod lock
        for i, smp in enumerate(group):
            t_now = smp["timeSec"]
            if len(live_slots) <= 1:
                continue

            cur_e = live_slots[active_idx]["smoothEnergy"][i]
            best_idx = max(range(len(live_slots)), key=lambda idx: live_slots[idx]["smoothEnergy"][i])
            best_e = live_slots[best_idx]["smoothEnergy"][i]

            held_long_enough = (t_now - last_switch_time) >= min_hold_sec
            clear_winner = (
                best_idx != active_idx
                and best_e >= max(cur_e * 1.35, cur_e + 1.8)
                and abs(live_slots[best_idx]["cx"] - active_cx) >= 0.09
            )

            if held_long_enough and clear_winner:
                if candidate_idx == best_idx and candidate_since is not None:
                    if (t_now - candidate_since) >= switch_confirm_sec:
                        new_cx = live_slots[best_idx]["cx"]
                        if switch_style == "cut":
                            emit_kf(max(shot_start, t_now - 0.005), active_cx, len(live_slots), s_idx, active_idx)
                            emit_kf(t_now, new_cx, len(live_slots), s_idx, best_idx)
                        else:
                            # Crisp 0.35s S-curve whip-glide, then rock-solid tripod lock!
                            steps_ease = 6
                            t0 = t_now
                            emit_kf(t0, active_cx, len(live_slots), s_idx, active_idx)
                            for st in range(1, steps_ease + 1):
                                frac = st / steps_ease
                                eased_cx = active_cx + (new_cx - active_cx) * _smoothstep(frac)
                                emit_kf(
                                    min(shot_end, t0 + ease_sec * frac),
                                    eased_cx,
                                    len(live_slots),
                                    s_idx,
                                    best_idx if frac >= 0.5 else active_idx,
                                )
                        active_idx = best_idx
                        active_cx = new_cx
                        last_cx = new_cx
                        last_switch_time = t_now
                        candidate_idx = None
                        candidate_since = None
                        switches_in_shot += 1
                else:
                    candidate_idx = best_idx
                    candidate_since = t_now
            else:
                candidate_idx = None
                candidate_since = None

        # Hold flat to end of shot
        emit_kf(shot_end, active_cx, len(live_slots), s_idx, active_idx)
        last_cx = active_cx
        shots_summary.append(
            {
                "shotId": s_idx,
                "startSec": shot_start,
                "endSec": shot_end,
                "durationSec": round(shot_dur, 2),
                "liveSpeakers": len(live_slots),
                "speakerSlots": [
                    {
                        "slotId": sl["slotId"], "cx": round(sl["cx"], 3), "rawCx": sl["rawCx"], "rawCy": sl["rawCy"],
                        "hits": sl["hits"], "meanEnergy": sl["meanEnergy"],
                    }
                    for sl in live_slots
                ],
                "switches": switches_in_shot,
                "layout": "split" if split_pair else "track",
                **({"splitPair": split_pair} if split_pair else {}),
            }
        )

    # Ensure final keyframe covers full duration
    if keyframes and keyframes[-1]["timeSec"] < total_duration:
        emit_kf(total_duration, last_cx, keyframes[-1]["facesDetected"], len(shot_groups) - 1, None)

    two_speaker_ratio = two_speaker_samples / total_samples if total_samples > 0 else 0.0
    return {
        "twoSpeakerRatio": round(two_speaker_ratio, 3),
        "recommendedMode": (
            "podcast-split" if two_speaker_ratio >= 0.95 else "shot-aware" if two_speaker_ratio > 0 else "face-track"
        ),
        "shots": shots_summary,
        "keyframes": keyframes,
    }


def render_podcast_split(
    video_path: Path, out_mp4: Path, out_width: int = 1080, out_height: int = 1920, target_fps: int = 30
) -> None:
    half_h = (out_height - 8) // 2  # 8px dark sleek divider between speakers
    filter_complex = (
        f"[0:v]setpts=PTS-STARTPTS,fps={target_fps},split=2[left][right];"
        f"[left]crop=iw/2:ih:0:0,scale={out_width}:{half_h}:force_original_aspect_ratio=increase,"
        f"crop={out_width}:{half_h}[top];"
        f"[right]crop=iw/2:ih:iw/2:0,scale={out_width}:{half_h}:force_original_aspect_ratio=increase,"
        f"crop={out_width}:{half_h}[bot];"
        f"[top]pad={out_width}:{half_h + 8}:0:0:color=#09090B[top_pad];"
        f"[top_pad][bot]vstack=inputs=2[v];"
        f"[0:a]asetpts=PTS-STARTPTS,aresample=async=1:first_pts=0[a]"
    )
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg",
        "-y",
        "-hide_banner",
        "-fflags",
        "+genpts",
        "-i",
        str(video_path),
        "-filter_complex",
        filter_complex,
        "-map",
        "[v]",
        "-map",
        "[a]",
        "-r",
        str(target_fps),
        "-fps_mode",
        "cfr",
        "-c:v",
        "libx264",
        "-g",
        str(target_fps),
        "-keyint_min",
        str(target_fps),
        "-crf",
        "20",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-avoid_negative_ts",
        "make_zero",
        "-movflags",
        "+faststart",
        str(out_mp4),
    ]
    proc = run_cmd(cmd)
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg podcast-split failed:\n{proc.stderr[-600:]}")


def _linear_expr(points: list[tuple[float, float]]) -> str:
    """ffmpeg expression of t: straight lines between (time, value) points, flat before the first and after the last."""
    pts: list[tuple[float, float]] = []
    for t, v in sorted(points, key=lambda p: p[0]):
        if pts and t <= pts[-1][0]:
            pts[-1] = (pts[-1][0], v)
        else:
            pts.append((t, v))
    if len(pts) == 1:
        return f"{pts[0][1]:.2f}"
    terms = [f"lt(t,{pts[0][0]:.3f})*{pts[0][1]:.2f}"]
    for (t0, v0), (t1, v1) in zip(pts, pts[1:]):
        slope = (v1 - v0) / (t1 - t0)
        terms.append(f"gte(t,{t0:.3f})*lt(t,{t1:.3f})*({v0:.2f}+{slope:.4f}*(t-{t0:.3f}))")
    terms.append(f"gte(t,{pts[-1][0]:.3f})*{pts[-1][1]:.2f}")
    return "+".join(terms)


def _step_expr(spans: list[tuple[float, float, float]], default: float) -> str:
    """ffmpeg expression of t: `value` inside each [start, end) span, `default` elsewhere."""
    terms = [f"{default:.2f}"] + [
        f"gte(t,{a:.3f})*lt(t,{b:.3f})*({v - default:.2f})" for a, b, v in spans if b > a and abs(v - default) > 0.005
    ]
    return "+".join(terms)


def shot_spans(shots: list[dict]) -> list[tuple[float, float, dict]]:
    """Each analysed shot as a [start, end) span, cut halfway between its first sample and the last of the shot before."""
    spans = []
    for i, shot in enumerate(shots):
        start = 0.0 if i == 0 else (shots[i - 1]["endSec"] + shot["startSec"]) / 2
        end = (shot["endSec"] + shots[i + 1]["startSec"]) / 2 if i + 1 < len(shots) else 1e9
        spans.append((start, end, shot))
    return spans


def render_shot_aware(
    video_path: Path,
    out_mp4: Path,
    track: dict,
    out_width: int = 1080,
    out_height: int = 1920,
    target_fps: int = 30,
    allow_split: bool = True,
) -> None:
    """One pass: the track crop follows the cropTrack keyframes; wide two-shots switch to a split of those two faces."""
    meta = probe_video(video_path)
    src_w, src_h = meta["width"], meta["height"]
    crop_w = min(src_w, int(round(src_h * (out_width / out_height))))
    keyframes = track.get("keyframes") or [{"timeSec": 0.0, "cropX": max(0, (src_w - crop_w) // 2)}]
    x_expr = _linear_expr([(float(k["timeSec"]), float(k["cropX"])) for k in keyframes])
    track_chain = f"crop={crop_w}:{src_h}:x='{x_expr}':y=0,scale={out_width}:{out_height}:flags=lanczos"

    spans = [(a, b, shot) for a, b, shot in shot_spans(track.get("shots") or []) if shot.get("layout") == "split"]
    if not allow_split or not spans:
        graph = f"[0:v]setpts=PTS-STARTPTS,fps={target_fps},{track_chain}[v]"
    else:
        half_h = (out_height - 8) // 2
        face = sorted(p["faceH"] for _a, _b, shot in spans for p in shot["splitPair"])[len(spans)]
        ch = int(min(src_h, max(src_h * 0.45, face * src_h / 0.26)))
        cw = int(round(ch * out_width / half_h))
        if cw > src_w:
            cw, ch = src_w, int(round(src_w * half_h / out_width))
        ch -= ch % 2
        cw -= cw % 2

        def side(i: int) -> tuple[str, str]:
            xs = [(a, b, min(max(0.0, shot["splitPair"][i]["cx"] * src_w - cw / 2), src_w - cw)) for a, b, shot in spans]
            ys = [(a, b, min(max(0.0, shot["splitPair"][i]["cy"] * src_h - ch * 0.4), src_h - ch)) for a, b, shot in spans]
            return _step_expr(xs, xs[0][2]), _step_expr(ys, ys[0][2])

        (lx, ly), (rx, ry) = side(0), side(1)
        enable = "+".join(f"between(t,{a:.3f},{min(b, 1e8) - 0.001:.3f})" for a, b, _shot in spans)
        graph = (
            f"[0:v]setpts=PTS-STARTPTS,fps={target_fps},split=3[tv][lv][rv];"
            f"[tv]{track_chain}[trk];"
            f"[lv]crop={cw}:{ch}:x='{lx}':y='{ly}',scale={out_width}:{half_h}:flags=lanczos,"
            f"pad={out_width}:{half_h + 8}:0:0:color=#09090B[top];"
            f"[rv]crop={cw}:{ch}:x='{rx}':y='{ry}',scale={out_width}:{half_h}:flags=lanczos[bot];"
            f"[top][bot]vstack=inputs=2,pad={out_width}:{out_height}:0:0:color=#09090B[two];"
            f"[trk][two]overlay=0:0:enable='{enable}'[v]"
        )
    audio = ["-map", "[a]", "-c:a", "aac", "-b:a", "192k"] if meta["hasAudio"] else []
    if audio:
        graph += ";[0:a]asetpts=PTS-STARTPTS,aresample=async=1:first_pts=0[a]"
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg", "-y", "-hide_banner", "-fflags", "+genpts", "-i", str(video_path),
        "-filter_complex", graph, "-map", "[v]", *audio,
        "-r", str(target_fps), "-fps_mode", "cfr", "-c:v", "libx264", "-g", str(target_fps),
        "-keyint_min", str(target_fps), "-crf", "20", "-pix_fmt", "yuv420p",
        "-avoid_negative_ts", "make_zero", "-movflags", "+faststart", str(out_mp4),
    ]
    proc = run_cmd(cmd)
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg shot-aware crop failed:\n{proc.stderr[-600:]}")


def render_center_or_weighted_crop(
    video_path: Path,
    out_mp4: Path,
    center_x_norm: float,
    out_width: int = 1080,
    out_height: int = 1920,
    target_fps: int = 30,
) -> None:
    meta = probe_video(video_path)
    src_w, src_h = meta["width"], meta["height"]
    crop_w = min(src_w, int(round(src_h * (out_width / out_height))))
    crop_x = int(round(center_x_norm * src_w - crop_w / 2))
    crop_x = max(0, min(max(0, src_w - crop_w), crop_x))

    vf = (
        f"setpts=PTS-STARTPTS,fps={target_fps},"
        f"crop={crop_w}:{src_h}:{crop_x}:0,"
        f"scale={out_width}:{out_height}:flags=lanczos"
    )
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg",
        "-y",
        "-hide_banner",
        "-fflags",
        "+genpts",
        "-i",
        str(video_path),
        "-vf",
        vf,
        "-af",
        "asetpts=PTS-STARTPTS,aresample=async=1:first_pts=0",
        "-map",
        "0:v:0",
        "-map",
        "0:a?",
        "-r",
        str(target_fps),
        "-fps_mode",
        "cfr",
        "-c:v",
        "libx264",
        "-g",
        str(target_fps),
        "-keyint_min",
        str(target_fps),
        "-crf",
        "20",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-avoid_negative_ts",
        "make_zero",
        "-movflags",
        "+faststart",
        str(out_mp4),
    ]
    proc = run_cmd(cmd)
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg vertical crop failed:\n{proc.stderr[-600:]}")


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Smart 16:9 -> 9:16 active-speaker tripod-locked tracking & 2-speaker podcast split."
    )
    parser.add_argument("video", type=Path, help="Input 16:9 video path")
    parser.add_argument(
        "--mode",
        choices=["auto", "face-track", "podcast-split", "center"],
        default="auto",
        help="Reframing strategy (default: auto)",
    )
    parser.add_argument("--out-video", type=Path, default=None, help="Optional output 9:16 MP4 path")
    parser.add_argument(
        "--out-track",
        type=Path,
        default=None,
        help="Optional output JSON path for Remotion tripod-locked cropTrack keyframes",
    )
    parser.add_argument("--sample-fps", type=float, default=5.0, help="Analysis sample rate per second (default: 5.0)")
    parser.add_argument(
        "--min-hold",
        type=float,
        default=2.4,
        help="Minimum seconds to lock on an active speaker before switching (default: 2.4)",
    )
    parser.add_argument(
        "--switch-confirm",
        type=float,
        default=0.85,
        help="Seconds a new speaker must dominate before camera switches (default: 0.85)",
    )
    parser.add_argument(
        "--switch-style",
        choices=["ease", "cut"],
        default="ease",
        help="Speaker switch inside same shot: crisp 0.35s S-curve 'ease' or instant 'cut' (default: ease)",
    )
    parser.add_argument("--width", type=int, default=1080, help="Target vertical width (default: 1080)")
    parser.add_argument("--height", type=int, default=1920, help="Target vertical height (default: 1920)")
    # Legacy flags preserved for CLI backwards compatibility
    parser.add_argument("--smoothing", type=float, default=0.18, help=argparse.SUPPRESS)
    parser.add_argument("--deadzone", type=float, default=0.04, help=argparse.SUPPRESS)
    args = parser.parse_args()

    if not args.video.exists():
        print(f"Error: file not found: {args.video}", file=sys.stderr)
        return 1

    meta = probe_video(args.video)
    opencv_available = False
    opencv_note = "opencv-python not installed"
    try:
        import cv2
        import numpy  # noqa: F401

        if hasattr(cv2, "CascadeClassifier"):
            opencv_available = True
        else:
            opencv_note = f"OpenCV {cv2.__version__} has no Haar cascades (removed in 5.x)"
    except ImportError:
        opencv_available = False

    selected_mode = args.mode
    track_data: dict = {
        "source": args.video.name,
        "sourceWidth": meta["width"],
        "sourceHeight": meta["height"],
        "sourceFps": meta["fps"],
        "durationSec": meta["durationSec"],
        "opencvAvailable": opencv_available,
        "trackerVersion": "2.0-active-speaker-tripod",
        "keyframes": [],
    }

    if selected_mode in ("auto", "face-track") and opencv_available:
        analysis = analyze_faces_opencv(
            args.video,
            sample_fps=args.sample_fps,
            min_hold_sec=args.min_hold,
            switch_confirm_sec=args.switch_confirm,
            switch_style=args.switch_style,
            out_width=args.width,
            out_height=args.height,
        )
        track_data["twoSpeakerRatio"] = analysis["twoSpeakerRatio"]
        track_data["shots"] = analysis["shots"]
        track_data["keyframes"] = analysis["keyframes"]
        if selected_mode == "auto":
            selected_mode = analysis["recommendedMode"]
    elif selected_mode in ("auto", "face-track") and not opencv_available:
        track_data["note"] = (
            f"{opencv_note}; fell back to center crop. "
            "Install 'pip install \"opencv-python-headless<5\"' for active-speaker tracking."
        )
        selected_mode = "center"

    track_data["selectedMode"] = selected_mode

    if args.out_track:
        args.out_track.parent.mkdir(parents=True, exist_ok=True)
        args.out_track.write_text(json.dumps(track_data, indent=2) + "\n", encoding="utf-8")

    if args.out_video:
        if track_data.get("shots") is not None and selected_mode in ("face-track", "shot-aware", "podcast-split"):
            render_shot_aware(
                args.video, args.out_video, track_data, args.width, args.height,
                allow_split=args.mode != "face-track",
            )
        elif selected_mode == "podcast-split":
            render_podcast_split(args.video, args.out_video, args.width, args.height)
        else:
            cx = 0.5
            if track_data["keyframes"]:
                cx = sum(k["centerXNorm"] for k in track_data["keyframes"]) / len(track_data["keyframes"])
            render_center_or_weighted_crop(args.video, args.out_video, cx, args.width, args.height)

    print(
        json.dumps(
            {
                "status": "ok",
                "selectedMode": selected_mode,
                "trackerVersion": track_data["trackerVersion"],
                "shotsDetected": len(track_data.get("shots", [])),
                "keyframesCount": len(track_data["keyframes"]),
                "outTrack": str(args.out_track) if args.out_track else None,
                "outVideo": str(args.out_video) if args.out_video else None,
            },
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
