"""Pick the game words: the categories the trained model recognizes best.

A word the model rarely gets right is no fun to draw, so the game only asks
for categories with a high top-1 accuracy on the validation drawings.

Usage: python game_words.py <data_dir> <out_dir> [min_accuracy, default 0.75]
Reads <out_dir>/weights.pt and adds "gameWords" to <out_dir>/model.json.
"""

import json
import sys
from pathlib import Path

import numpy as np
import torch

from train import VAL_PER_CLASS, SketchNet, to_input

# Recognized well, but too trivial to be a fun prompt.
TRIVIAL = {"line", "circle", "square", "triangle", "zigzag"}


def main() -> None:
    data_dir, out = Path(sys.argv[1]), Path(sys.argv[2])
    minimum = float(sys.argv[3]) if len(sys.argv) > 3 else 0.75
    manifest = json.loads((out / "model.json").read_text())
    categories = manifest["categories"]
    model = SketchNet(len(categories))
    model.load_state_dict(torch.load(out / "weights.pt"))
    model.eval()

    accuracy = {}
    with torch.no_grad():
        for label, name in enumerate(categories):
            rows = torch.from_numpy(np.load(data_dir / f"{name}.npy")[:VAL_PER_CLASS])
            accuracy[name] = (model(to_input(rows)).argmax(1) == label).float().mean().item()

    words = sorted(name for name, value in accuracy.items() if value >= minimum and name not in TRIVIAL)
    manifest["gameWords"] = words
    (out / "model.json").write_text(json.dumps(manifest))
    worst = sorted(accuracy.items(), key=lambda item: item[1])[:5]
    print(f"{len(words)} game words with top-1 >= {minimum}; hardest: {worst}")


if __name__ == "__main__":
    main()
