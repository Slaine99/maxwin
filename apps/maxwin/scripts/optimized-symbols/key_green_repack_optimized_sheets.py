"""
Strip green screen from optimized reel symbol frames, then repack the PNG atlas + JSON.

Uses (1) a *broad* ffmpeg colorkey chain, then (2) a PIL pass that deletes any pixel
where green still wins R/B (leftover spill). Safe when the art has no intentional greens.
Edit FFMPEG_FILTER or strip_green_pil_in_place() to tune.

Prereqs: ffmpeg on PATH, Python 3.10+, Pillow.
Usage (from this folder or anywhere):
  python key_green_repack_optimized_sheets.py --atlas maxwin
  python key_green_repack_optimized_sheets.py --atlas scatter
  python key_green_repack_optimized_sheets.py --atlas maxwin --dry-run
  python key_green_repack_optimized_sheets.py --input-dir "D:/path/to/frames" --atlas maxwin
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

# Pass 1: very broad ffmpeg colorkey (similarity:blend) — all typical screen/spill greens
FFMPEG_FILTER = (
    "format=rgb24,"
    "colorkey=0x00ff00:0.66:0.32,"
    "colorkey=0x00e818:0.52:0.24,"
    "colorkey=0x00a828:0.45:0.20,"
    "colorkey=0x00b838:0.40:0.16,"
    "colorkey=0x3cff3c:0.42:0.18,"
    "colorkey=0x5cff4a:0.35:0.15,"
    "colorkey=0x9aff20:0.30:0.12,"
    "colorkey=0xb8ff3a:0.26:0.10,"
    "colorkey=0x00c868:0.45:0.16,"
    "colorkey=0x00a060:0.38:0.14,"
    "colorkey=0x40d060:0.32:0.12,"
    "format=rgba"
)

# (frames subfolder, atlas json, atlas png) — all live under static/.../optimized/
SHEET_PRESETS: dict[str, tuple[str, str, str]] = {
    "maxwin": (
        "maxwin_symbol",
        "maxwin_symbol_sheet.json",
        "maxwin_symbol_sheet.png",
    ),
    "scatter": (
        "scatter_symbol",
        "scatter_symbol_sheet.json",
        "scatter_symbol_sheet.png",
    ),
}


def strip_green_pil_in_place(png_path: Path) -> None:
    """
    Pass 2: nuke any pixel where green still dominates the RGB (leftover spill / fringe).
    Safe when the symbol has no important greens. Pure PIL (no numpy).
    """
    from PIL import Image

    im = Image.open(png_path).convert("RGBA")
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 3:
                continue
            if g > r + 12 and g > b + 12 and g > 36:
                px[x, y] = (0, 0, 0, 0)
            elif (g * 120) > (r + b) * 100 and g > r + 4 and g > b + 4 and g > 28:
                px[x, y] = (0, 0, 0, 0)
    im.save(png_path, "PNG", optimize=True)


def run_ffmpeg_key(in_path: Path, out_path: Path) -> None:
    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(in_path),
        "-vf",
        FFMPEG_FILTER,
        "-frames:v",
        "1",
        "-update",
        "1",
        str(out_path),
    ]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(
            f"ffmpeg failed for {in_path}:\n{r.stderr or r.stdout}"
        )


def repack_atlas(frames_dir: Path, json_path: Path, png_path: Path) -> None:
    from PIL import Image

    with open(json_path, encoding="utf-8") as f:
        data = json.load(f)

    meta = data.get("meta") or {}
    size = (meta.get("size") or {}).get("w"), (meta.get("size") or {}).get("h")
    if not all(size) or not isinstance(size[0], int) or not isinstance(size[1], int):
        raise SystemExit("atlas json missing meta.size.w / meta.size.h")

    w, h = size[0], size[1]
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    frames: dict = data.get("frames") or {}
    for name, fr in frames.items():
        fpath = frames_dir / name
        if not fpath.is_file():
            raise SystemExit(f"Missing keyed frame: {fpath}")
        im = Image.open(fpath).convert("RGBA")
        fr_info = (fr or {}).get("frame") or {}
        x, y, fw, fh = int(fr_info.get("x", 0)), int(fr_info.get("y", 0)), int(
            fr_info.get("w", 0)
        ), int(fr_info.get("h", 0))
        if im.size != (fw, fh) and (fw, fh) != (0, 0):
            im = im.resize((fw, fh), Image.Resampling.LANCZOS)
        out.paste(im, (x, y), im)

    png_path.parent.mkdir(parents=True, exist_ok=True)
    out.save(png_path, "PNG", optimize=True)
    print(f"Wrote atlas {png_path} ({w}x{h})")


def main() -> int:
    here = Path(__file__).resolve().parent
    opt_root = (here / "../../static/assets/newui/newhud/optimized").resolve()

    ap = argparse.ArgumentParser(description="Chroma-key symbol frames and repack PNG sheet")
    ap.add_argument(
        "--atlas",
        choices=tuple(SHEET_PRESETS.keys()),
        default="maxwin",
        help="Which sheet preset: frame folder + json/png names (default: maxwin)",
    )
    ap.add_argument(
        "--input-dir",
        type=Path,
        default=None,
        help="Override frame directory (default: .../optimized/<frames folder from --atlas>)",
    )
    ap.add_argument(
        "--no-repack",
        action="store_true",
        help="Only run ffmpeg on each frame, do not rebuild the combined atlas PNG",
    )
    ap.add_argument(
        "--dry-run",
        action="store_true",
        help="Print paths and count only",
    )
    ap.add_argument(
        "--no-pil",
        action="store_true",
        help="ffmpeg colorkey only (skip the PIL green-dominance pass)",
    )
    args = ap.parse_args()

    subdir, jname, pname = SHEET_PRESETS[args.atlas]
    input_dir = (
        args.input_dir.resolve() if args.input_dir else (opt_root / subdir)
    )
    # Atlas JSON/PNG are always alongside the parent of the frame folder
    optimized = input_dir.parent
    json_path = optimized / jname
    out_png = optimized / pname

    if not input_dir.is_dir():
        print("Input directory does not exist:", input_dir, file=sys.stderr)
        return 1
    if not args.no_repack and not json_path.is_file():
        print("Need atlas json to repack:", json_path, file=sys.stderr)
        return 1

    frames = sorted(input_dir.glob("frame_*.png"))
    frames = [p for p in frames if p.is_file() and not p.name.startswith("_")]
    if not frames:
        print("No frame_*.png under", input_dir, file=sys.stderr)
        return 1

    if args.dry_run:
        print("Would process", len(frames), "frames in", input_dir)
        if not args.no_repack:
            print("Would repack", out_png, "using", json_path)
        return 0

    d = input_dir
    for i, src in enumerate(frames):
        if i % 20 == 0 or i == len(frames) - 1:
            print(f"  key {i + 1}/{len(frames)}: {src.name}")
        # mkstemp + close handle so Windows lets ffmpeg / Pillow open the file
        fd, tmp_str = tempfile.mkstemp(suffix=".png", dir=d)
        os.close(fd)
        tmp = Path(tmp_str)
        try:
            run_ffmpeg_key(src, tmp)
            if not args.no_pil:
                strip_green_pil_in_place(tmp)
            os.replace(tmp, src)
        except Exception:
            if tmp.is_file():
                tmp.unlink(missing_ok=True)
            raise
    print("ffmpeg+PIL in place:", input_dir, "(PIL" + (" off" if args.no_pil else " on") + ")")

    if not args.no_repack:
        repack_atlas(input_dir, json_path, out_png)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
