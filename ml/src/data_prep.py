"""
Data preparation pipeline:
  1. Validate raw images (corrupt check, min-size check)
  2. Remove identical files (near-copies are not detected)
  3. Split into train / val / test (70 / 15 / 15)
  4. Save a manifest CSV for reproducibility

Usage:
    python -m ml.src.data_prep --raw ml/data/raw --out ml/data/processed
"""

import argparse
import hashlib
import shutil
import csv
from pathlib import Path
from PIL import Image, UnidentifiedImageError
import random

CLASSES = [
    "pothole",
    "waste_dumping",
    "broken_infrastructure",
    "waterlogging",
    "road_infrastructure",
    "other",
]

SPLITS = {"train": 0.70, "val": 0.15, "test": 0.15}
MIN_WIDTH = 100
MIN_HEIGHT = 100
VALID_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


# ---------- helpers ----------

def image_hash(path: Path) -> str:
    """MD5 of raw bytes — catches exact duplicates."""
    return hashlib.md5(path.read_bytes()).hexdigest()


def is_valid_image(path: Path) -> tuple[bool, str]:
    if path.suffix.lower() not in VALID_EXTENSIONS:
        return False, "unsupported extension"
    try:
        with Image.open(path) as img:
            img.verify()          # catches truncated / corrupt files
        with Image.open(path) as img:
            w, h = img.size
            if w < MIN_WIDTH or h < MIN_HEIGHT:
                return False, f"too small ({w}x{h})"
    except (UnidentifiedImageError, Exception) as e:
        return False, str(e)
    return True, "ok"


def split_list(items: list, ratios: dict, seed: int = 42) -> dict:
    random.seed(seed)
    random.shuffle(items)
    n = len(items)
    cut1 = int(n * ratios["train"])
    cut2 = cut1 + int(n * ratios["val"])
    return {
        "train": items[:cut1],
        "val":   items[cut1:cut2],
        "test":  items[cut2:],
    }


# ---------- main ----------

def prepare(raw_dir: str, out_dir: str):
    raw = Path(raw_dir)
    out = Path(out_dir)

    manifest_rows = []
    total_kept = total_skipped = total_dupes = 0

    for cls in CLASSES:
        cls_dir = raw / cls
        if not cls_dir.exists():
            print(f"[WARN] Missing class folder: {cls_dir}")
            continue

        all_images = [
            p for p in cls_dir.iterdir()
            if p.suffix.lower() in VALID_EXTENSIONS
        ]

        # 1. Validate
        valid = []
        for img_path in all_images:
            ok, reason = is_valid_image(img_path)
            if ok:
                valid.append(img_path)
            else:
                print(f"  [SKIP] {img_path.name} — {reason}")
                total_skipped += 1

        # 2. Deduplicate
        seen_hashes: set[str] = set()
        unique = []
        for img_path in valid:
            h = image_hash(img_path)
            if h in seen_hashes:
                print(f"  [DUPE] {img_path.name}")
                total_dupes += 1
            else:
                seen_hashes.add(h)
                unique.append(img_path)

        # 3. Split
        splits = split_list(unique, SPLITS)

        # 4. Copy to processed/
        for split_name, paths in splits.items():
            dest_dir = out / split_name / cls
            dest_dir.mkdir(parents=True, exist_ok=True)
            for src in paths:
                dest = dest_dir / src.name
                shutil.copy2(src, dest)
                manifest_rows.append({
                    "split": split_name,
                    "class": cls,
                    "filename": src.name,
                    "path": str(dest.relative_to(out)),
                })
                total_kept += 1

        print(
            f"[{cls}] total={len(all_images)}  "
            f"valid={len(valid)}  unique={len(unique)}  "
            f"train={len(splits['train'])}  "
            f"val={len(splits['val'])}  "
            f"test={len(splits['test'])}"
        )

    # 5. Write manifest
    manifest_path = out / "manifest.csv"
    with open(manifest_path, "w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=["split", "class", "filename", "path"])
        writer.writeheader()
        writer.writerows(manifest_rows)

    print(f"\nDone — kept: {total_kept}  skipped: {total_skipped}  dupes removed: {total_dupes}")
    print(f"Manifest saved to {manifest_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--raw", default="ml/data/raw")
    parser.add_argument("--out", default="ml/data/processed")
    args = parser.parse_args()
    prepare(args.raw, args.out)
