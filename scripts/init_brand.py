#!/usr/bin/env python3
"""
White-label Brand Kit profile manager for Prism Cut (zero external dependencies).

Creates, lists, and validates reusable creator/channel/client brand JSON files
so every rendered video, cover still, and publish-kit.md automatically carries
your channel name, @handle, logo, custom colors, watermark, source credit style,
and CTA without repeating them in every prompt.

Examples:
  # Create a new channel brand profile
  python scripts/init_brand.py --slug podcast-clips --channel-name "Klip Podcast ID" \
    --handle "@klippodcastid" --platform youtube --theme citrus-pulse \
    --template clean-modern --watermark-mode handle --source-credit

  # List saved brand profiles
  python scripts/init_brand.py --list

  # Validate an existing brand JSON
  python scripts/init_brand.py --validate prism-clips/_brands/podcast-clips.json
"""

import argparse
import json
import re
import sys
from pathlib import Path

VALID_THEMES = {
    "citrus-pulse",
    "emerald-bounce",
    "cobalt-spark",
    "crimson-noir",
    "noir-dossier",
    "violet-neon",
    "monochrome-clean",
    "custom",
}

VALID_TEMPLATES = {
    "clean-modern",
    "pop-kinetic",
    "split-broll",
    "editorial-frame",
    "case-dossier",
}

VALID_PLATFORMS = {"youtube", "tiktok", "instagram", "linkedin", "multi"}
VALID_WATERMARK_MODES = {"handle", "logo", "both", "none"}
VALID_WATERMARK_POSITIONS = {"top-left", "top-right", "bottom-left"}
HEX_COLOR_RE = re.compile(r"^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$")

ARCHETYPES = {
    "podcast-hype": {
        "defaultTheme": "citrus-pulse",
        "defaultTemplate": "clean-modern",
        "fontDisplay": "Plus Jakarta Sans",
        "fontBody": "Inter",
        "captionStyle": "pill-bounce",
        "motionFeel": "snappy-spring",
        "sfxProfile": "tactile-pop",
        "coverLayout": "split-reaction-center",
        "lowerThirdStyle": "frosted-card",
    },
    "news-authority": {
        "defaultTheme": "crimson-noir",
        "defaultTemplate": "editorial-frame",
        "fontDisplay": "Oswald",
        "fontBody": "Inter",
        "captionStyle": "news-lower-third",
        "motionFeel": "crisp-damped",
        "sfxProfile": "subtle-editorial",
        "coverLayout": "breaking-headline-bar",
        "lowerThirdStyle": "news-chyron",
    },
    "cinematic-story": {
        "defaultTheme": "monochrome-clean",
        "defaultTemplate": "editorial-frame",
        "fontDisplay": "Georgia",
        "fontBody": "Inter",
        "captionStyle": "cinematic-glow",
        "motionFeel": "slow-crossfade",
        "sfxProfile": "ambient-minimal",
        "coverLayout": "poetic-lower-serif",
        "lowerThirdStyle": "minimal-hairline",
    },
    "tech-modern": {
        "defaultTheme": "cobalt-spark",
        "defaultTemplate": "split-broll",
        "fontDisplay": "Space Grotesk",
        "fontBody": "JetBrains Mono",
        "captionStyle": "clean-pill",
        "motionFeel": "sharp-tech",
        "sfxProfile": "ui-click-whoosh",
        "coverLayout": "glass-data-hero",
        "lowerThirdStyle": "glass-3d-dock",
    },
    "minimal-editorial": {
        "defaultTheme": "monochrome-clean",
        "defaultTemplate": "clean-modern",
        "fontDisplay": "Inter",
        "fontBody": "Inter",
        "captionStyle": "clean-sentence",
        "motionFeel": "smooth-restrained",
        "sfxProfile": "ultra-minimal",
        "coverLayout": "apple-clean-frame",
        "lowerThirdStyle": "subtle-pill",
    },
    "mystery-dossier": {
        "defaultTheme": "noir-dossier",
        "defaultTemplate": "case-dossier",
        "fontDisplay": "Georgia",
        "fontBody": "JetBrains Mono",
        "captionStyle": "documentary-highlight",
        "motionFeel": "suspense-25d",
        "sfxProfile": "noir-dossier",
        "coverLayout": "evidence-board-dossier",
        "lowerThirdStyle": "dossier-tab",
    },
}


def slugify(value: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9_-]+", "-", value.strip().lower()).strip("-")
    return slug or "my-brand"


def validate_brand_dict(data: dict) -> list[str]:
    errors: list[str] = []
    if not isinstance(data, dict):
        return ["Root JSON value must be an object."]

    identity = data.get("identity")
    if not isinstance(identity, dict):
        errors.append("Missing 'identity' object.")
    else:
        if not str(identity.get("channelName", "")).strip():
            errors.append("identity.channelName must be non-empty.")
        if identity.get("platform") not in VALID_PLATFORMS:
            errors.append(f"identity.platform must be one of {sorted(VALID_PLATFORMS)}.")

    style = data.get("style")
    if not isinstance(style, dict):
        errors.append("Missing 'style' object.")
    else:
        if style.get("defaultTheme") not in VALID_THEMES:
            errors.append(f"style.defaultTheme must be one of {sorted(VALID_THEMES)}.")
        if style.get("defaultTemplate") not in VALID_TEMPLATES:
            errors.append(
                f"style.defaultTemplate must be one of {sorted(VALID_TEMPLATES)}."
            )
        for key in (
            "customPrimaryColor",
            "customSecondaryColor",
            "customTextColor",
            "customSurfaceColor",
        ):
            val = str(style.get(key, "")).strip()
            if val and not (HEX_COLOR_RE.match(val) or val.startswith("rgba(")):
                errors.append(f"style.{key} has invalid color format: {val!r}")

    wm = data.get("watermark")
    if not isinstance(wm, dict):
        errors.append("Missing 'watermark' object.")
    else:
        if wm.get("mode") not in VALID_WATERMARK_MODES:
            errors.append(f"watermark.mode must be one of {sorted(VALID_WATERMARK_MODES)}.")
        if wm.get("position") not in VALID_WATERMARK_POSITIONS:
            errors.append(
                f"watermark.position must be one of {sorted(VALID_WATERMARK_POSITIONS)}."
            )
        opacity = wm.get("opacity")
        if not isinstance(opacity, (int, float)) or not (0.0 <= float(opacity) <= 1.0):
            errors.append("watermark.opacity must be a number between 0.0 and 1.0.")

    return errors


def list_brands(brands_dir: Path) -> int:
    if not brands_dir.exists():
        print(json.dumps({"brandsDir": str(brands_dir), "brands": []}, indent=2))
        return 0

    rows = []
    for path in sorted(brands_dir.glob("*.json")):
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            rows.append(
                {
                    "slug": path.stem,
                    "path": str(path),
                    "channelName": data.get("identity", {}).get("channelName"),
                    "handle": data.get("identity", {}).get("handle"),
                    "platform": data.get("identity", {}).get("platform"),
                    "defaultTheme": data.get("style", {}).get("defaultTheme"),
                    "defaultTemplate": data.get("style", {}).get("defaultTemplate"),
                    "watermarkMode": data.get("watermark", {}).get("mode"),
                }
            )
        except Exception as exc:
            rows.append({"slug": path.stem, "path": str(path), "error": str(exc)})

    print(json.dumps({"brandsDir": str(brands_dir), "brands": rows}, indent=2))
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Create, list, or validate white-label Prism Cut brand profiles."
    )
    parser.add_argument(
        "--brands-dir",
        type=Path,
        default=Path("prism-clips/_brands"),
        help="Directory storing reusable brand JSON files (default: prism-clips/_brands)",
    )
    parser.add_argument("--list", action="store_true", help="List saved brand profiles")
    parser.add_argument(
        "--validate",
        type=Path,
        default=None,
        help="Validate an existing brand JSON file",
    )
    parser.add_argument("--slug", type=str, default="", help="Brand file slug (e.g. my-channel)")
    parser.add_argument("--channel-name", type=str, default="", help="Display channel or brand name")
    parser.add_argument("--handle", type=str, default="", help="Social handle (e.g. @mychannel)")
    parser.add_argument(
        "--platform",
        choices=sorted(VALID_PLATFORMS),
        default="multi",
        help="Primary platform (default: multi)",
    )
    parser.add_argument("--logo", type=str, default="", help="Optional logo filename or path (PNG/SVG)")
    parser.add_argument("--tagline", type=str, default="", help="Short channel tagline for covers/outros")
    parser.add_argument(
        "--archetype",
        choices=sorted(ARCHETYPES.keys()),
        default="podcast-hype",
        help="Distinct visual DNA archetype so multiple channels never look identical (default: podcast-hype)",
    )
    parser.add_argument(
        "--theme",
        choices=sorted(VALID_THEMES),
        default="",
        help="Default color theme preset (auto-picked from archetype if omitted)",
    )
    parser.add_argument(
        "--template",
        choices=sorted(VALID_TEMPLATES),
        default="",
        help="Default layout template (auto-picked from archetype if omitted)",
    )
    parser.add_argument("--primary", type=str, default="", help="Optional custom primary hex color")
    parser.add_argument("--secondary", type=str, default="", help="Optional custom secondary hex color")
    parser.add_argument("--text-color", type=str, default="", help="Optional custom text hex color")
    parser.add_argument("--surface", type=str, default="", help="Optional custom surface color")
    parser.add_argument(
        "--watermark-mode",
        choices=sorted(VALID_WATERMARK_MODES),
        default="handle",
        help="Watermark style (default: handle)",
    )
    parser.add_argument(
        "--watermark-pos",
        choices=sorted(VALID_WATERMARK_POSITIONS),
        default="top-right",
        help="Watermark corner position (default: top-right)",
    )
    parser.add_argument(
        "--watermark-opacity",
        type=float,
        default=0.78,
        help="Watermark opacity 0.0-1.0 (default: 0.78)",
    )
    parser.add_argument(
        "--source-credit",
        action="store_true",
        default=True,
        help="Show automatic source credit badge when clipping external videos (default: enabled)",
    )
    parser.add_argument(
        "--no-source-credit",
        action="store_false",
        dest="source_credit",
        help="Disable automatic source credit badge",
    )
    parser.add_argument(
        "--source-credit-prefix",
        type=str,
        default="Source:",
        help="Prefix for source attribution badge (default: 'Source:')",
    )
    parser.add_argument(
        "--cta-text",
        type=str,
        default="",
        help="Default closing CTA text (auto-generated from handle if omitted)",
    )
    parser.add_argument("--bio-link", type=str, default="", help="Optional link-in-bio URL for publish-kit.md")
    parser.add_argument(
        "--default-hashtags",
        type=str,
        default="#shorts,#reels",
        help="Comma-separated default channel hashtags for publish-kit.md",
    )
    args = parser.parse_args()

    if args.list:
        return list_brands(args.brands_dir)

    if args.validate:
        if not args.validate.exists():
            print(f"Error: file not found: {args.validate}", file=sys.stderr)
            return 1
        data = json.loads(args.validate.read_text(encoding="utf-8"))
        errs = validate_brand_dict(data)
        if errs:
            print(json.dumps({"valid": False, "errors": errs}, indent=2), file=sys.stderr)
            return 1
        print(json.dumps({"valid": True, "path": str(args.validate)}, indent=2))
        return 0

    channel_name = args.channel_name.strip() or args.slug.strip()
    if not channel_name:
        print(
            "Error: provide --channel-name (and/or --slug), or use --list / --validate.",
            file=sys.stderr,
        )
        return 1

    slug = slugify(args.slug or channel_name)
    handle = args.handle.strip()
    if handle and not handle.startswith("@"):
        handle = f"@{handle}"
    if not handle:
        handle = f"@{slug.replace('-', '')}"

    cta_text = args.cta_text.strip() or f"Follow {handle} for more clips!"
    hashtags = [
        (h.strip() if h.strip().startswith("#") else f"#{h.strip()}")
        for h in args.default_hashtags.split(",")
        if h.strip()
    ]

    arch = ARCHETYPES[args.archetype]
    chosen_theme = args.theme or arch["defaultTheme"]
    chosen_template = args.template or arch["defaultTemplate"]

    profile = {
        "schemaVersion": 2,
        "slug": slug,
        "archetype": args.archetype,
        "identity": {
            "channelName": channel_name,
            "handle": handle,
            "platform": args.platform,
            "logoPath": args.logo.strip(),
            "tagline": args.tagline.strip(),
            "bioLink": args.bio_link.strip(),
        },
        "visualDna": {
            "fontDisplay": arch["fontDisplay"],
            "fontBody": arch["fontBody"],
            "captionStyle": arch["captionStyle"],
            "motionFeel": arch["motionFeel"],
            "sfxProfile": arch["sfxProfile"],
            "coverLayout": arch["coverLayout"],
            "lowerThirdStyle": arch["lowerThirdStyle"],
        },
        "style": {
            "defaultTheme": chosen_theme,
            "defaultTemplate": chosen_template,
            "customPrimaryColor": args.primary.strip(),
            "customSecondaryColor": args.secondary.strip(),
            "customTextColor": args.text_color.strip(),
            "customSurfaceColor": args.surface.strip(),
        },
        "watermark": {
            "mode": args.watermark_mode,
            "position": args.watermark_pos,
            "opacity": round(max(0.0, min(1.0, args.watermark_opacity)), 2),
        },
        "sourceCredit": {
            "enabled": bool(args.source_credit),
            "prefix": args.source_credit_prefix.strip() or "Source:",
        },
        "cta": {
            "defaultText": cta_text,
            "defaultHashtags": hashtags,
        },
    }

    errs = validate_brand_dict(profile)
    if errs:
        print(json.dumps({"valid": False, "errors": errs}, indent=2), file=sys.stderr)
        return 1

    args.brands_dir.mkdir(parents=True, exist_ok=True)
    out_path = args.brands_dir / f"{slug}.json"
    out_path.write_text(json.dumps(profile, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"status": "created", "path": str(out_path), "profile": profile}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
