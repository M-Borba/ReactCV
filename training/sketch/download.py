"""Download the first N bitmaps of every Quick, Draw! category.

Each category is one .npy file of 28x28 uint8 bitmaps (rows of 784 bytes)
after an 80-byte header, so an HTTP range request fetches just the first N
rows instead of the whole file (about 100 MB each).

Usage: python download.py <out_dir> [per_class]
Data: Quick, Draw! by Google, CC BY 4.0.
"""

import sys
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

BASE = "https://storage.googleapis.com/quickdraw_dataset/full/numpy_bitmap/"
CATEGORIES = "https://raw.githubusercontent.com/googlecreativelab/quickdraw-dataset/master/categories.txt"
HEADER = 80
ROW = 784


def fetch(category: str, per_class: int, out: Path) -> str:
    target = out / f"{category}.npy"
    if target.exists():
        return category
    url = BASE + urllib.parse.quote(category) + ".npy"
    request = urllib.request.Request(url, headers={"Range": f"bytes={HEADER}-{HEADER + per_class * ROW - 1}"})
    with urllib.request.urlopen(request) as response:
        data = response.read()
    rows = np.frombuffer(data, dtype=np.uint8).reshape(-1, ROW)
    np.save(target, rows)
    return category


def main() -> None:
    out = Path(sys.argv[1])
    per_class = int(sys.argv[2]) if len(sys.argv) > 2 else 5500
    out.mkdir(parents=True, exist_ok=True)
    categories = urllib.request.urlopen(CATEGORIES).read().decode().strip().split("\n")
    (out / "categories.txt").write_text("\n".join(categories) + "\n")
    with ThreadPoolExecutor(16) as pool:
        for index, name in enumerate(pool.map(lambda c: fetch(c, per_class, out), categories), 1):
            if index % 50 == 0:
                print(f"{index}/{len(categories)} {name}", flush=True)
    print("done", len(categories))


if __name__ == "__main__":
    main()
