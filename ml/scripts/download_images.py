"""
Standalone image downloader for a single class.
Downloads into ml/data/review/<class_name>/ for manual review.
After reviewing, manually copy good images into ml/data/raw/<class_name>/

Usage:
    python ml/scripts/download_images.py --class_name other --count 150
    python ml/scripts/download_images.py --class_name pothole --count 100
"""

import argparse
import shutil
import time
from pathlib import Path
from icrawler.builtin import BingImageCrawler

QUERIES = {
    "pothole": [
        "road pothole India street",
        "road damage pothole India city",
        "pothole street Mumbai Delhi",
    ],
    "waste_dumping": [
        "garbage dump roadside India",
        "waste dumping India street",
        "overflowing dustbin India road",
    ],
    "broken_infrastructure": [
        "broken streetlight India road",
        "damaged public bench India",
        "broken traffic light India street",
        "broken footpath India",
    ],
    "waterlogging": [
        "waterlogging flooded road India monsoon",
        "road waterlogging after rain India",
        "flooded street India city",
    ],
    "road_infrastructure": [
        "broken road divider India highway",
        "damaged flyover bridge India",
        "faded road markings India street",
        "missing road sign India",
        "broken speed breaker India road",
        "damaged road railing India",
        "cracked bridge India",
        "broken overpass India",
        "missing road divider India",
        "damaged road barrier India highway",
    ],
    "other": [
        "India street road",
        "Mumbai street daytime",
        "Delhi road traffic",
        "Bangalore street scene",
        "Indian city road cars",
        "India urban road",
        "India footpath sidewalk",
        "Chennai street scene",
        "Pune road daytime",
        "Hyderabad street",
    ],
}


def unique_dest(review_dir: Path, suffix: str) -> Path:
    """Return a path that does not exist yet using timestamp + counter."""
    ts = int(time.time() * 1000)
    candidate = review_dir / f"{ts}{suffix}"
    counter = 0
    while candidate.exists():
        counter += 1
        candidate = review_dir / f"{ts}_{counter}{suffix}"
    return candidate


def download(class_name: str, count: int):
    if class_name not in QUERIES:
        print(f"Unknown class '{class_name}'. Available: {list(QUERIES.keys())}")
        return

    queries = QUERIES[class_name]
    per_query = max(count // len(queries), 60)

    review_dir = Path("ml/data/review") / class_name
    review_dir.mkdir(parents=True, exist_ok=True)

    print(f"Downloading ~{count} images for '{class_name}'")
    print(f"Saving to: {review_dir.resolve()}")
    print(f"Running {len(queries)} queries, ~{per_query} images each\n")

    for i, query in enumerate(queries, 1):
        print(f"  [{i}/{len(queries)}] Query: '{query}'")

        tmp_dir = review_dir / f"_tmp_{i}"
        tmp_dir.mkdir(parents=True, exist_ok=True)

        crawler = BingImageCrawler(
            storage={"root_dir": str(tmp_dir)},
            downloader_threads=4,
            log_level=50,
        )
        crawler.crawl(keyword=query, max_num=per_query)

        for img_path in sorted(tmp_dir.glob("*.[jJpP][pPnN][gG]")):
            dest = unique_dest(review_dir, img_path.suffix.lower())
            shutil.move(str(img_path), dest)

        shutil.rmtree(tmp_dir, ignore_errors=True)

    downloaded = list(review_dir.glob("*.[jJpP][pPnN][gG]"))
    print(f"\nDone — {len(downloaded)} images in {review_dir}")
    print("\nNext steps:")
    print(f"  1. Open {review_dir.resolve()}")
    print(f"  2. Delete bad/irrelevant images")
    print(f"  3. Copy good ones to:  ml/data/raw/{class_name}/")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--class_name", required=True, help="Class to download images for")
    parser.add_argument("--count", type=int, default=150, help="Approximate number of images")
    args = parser.parse_args()
    download(args.class_name, args.count)
