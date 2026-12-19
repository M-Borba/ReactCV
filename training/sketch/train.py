"""Train the sketch classifier and export it for the browser.

A small CNN over the 28x28 Quick, Draw! bitmaps (345 categories). Batch norm
is folded into the convolutions on export, and the weights are written as
float16 in the layouts PyTorch uses (conv [out, in, kh, kw], linear
[out, in], channel-first flatten), which is what the TypeScript inference in
src/components/SketchGame/sketchModel.ts expects.

Usage: python train.py <data_dir from download.py> <out_dir> [epochs]
Writes <out_dir>/model.bin, <out_dir>/model.json and <out_dir>/test_vectors.json.
"""

import json
import math
import sys
import time
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

VAL_PER_CLASS = 500
BATCH = 512


class SketchNet(nn.Module):
    def __init__(self, classes: int):
        super().__init__()
        self.c1, self.b1 = nn.Conv2d(1, 32, 3, padding=1), nn.BatchNorm2d(32)
        self.c2, self.b2 = nn.Conv2d(32, 64, 3, padding=1), nn.BatchNorm2d(64)
        self.c3, self.b3 = nn.Conv2d(64, 128, 3, padding=1), nn.BatchNorm2d(128)
        self.fc1 = nn.Linear(128 * 3 * 3, 256)
        self.fc2 = nn.Linear(256, classes)
        self.drop = nn.Dropout(0.3)

    def forward(self, x):
        x = F.max_pool2d(F.relu(self.b1(self.c1(x))), 2)  # 14
        x = F.max_pool2d(F.relu(self.b2(self.c2(x))), 2)  # 7
        x = F.max_pool2d(F.relu(self.b3(self.c3(x))), 2)  # 3
        x = self.drop(F.relu(self.fc1(x.flatten(1))))
        return self.fc2(x)


def augment(x: torch.Tensor) -> torch.Tensor:
    """Small random rotation, scale and shift: people draw a bit off-center and tilted."""
    n = x.shape[0]
    angle = (torch.rand(n, device=x.device) - 0.5) * math.radians(24)
    scale = 1 + (torch.rand(n, device=x.device) - 0.5) * 0.2
    shift = (torch.rand(n, 2, device=x.device) - 0.5) * 0.2
    cos, sin = torch.cos(angle) / scale, torch.sin(angle) / scale
    theta = torch.stack([torch.stack([cos, -sin, shift[:, 0]], 1), torch.stack([sin, cos, shift[:, 1]], 1)], 1)
    grid = F.affine_grid(theta, list(x.shape), align_corners=False)
    return F.grid_sample(x, grid, align_corners=False)


def load(data_dir: Path):
    categories = (data_dir / "categories.txt").read_text().strip().split("\n")
    train_x, train_y, val_x, val_y = [], [], [], []
    for label, name in enumerate(categories):
        rows = np.load(data_dir / f"{name}.npy")
        val_x.append(rows[:VAL_PER_CLASS])
        train_x.append(rows[VAL_PER_CLASS:])
        val_y.append(np.full(len(rows[:VAL_PER_CLASS]), label))
        train_y.append(np.full(len(rows[VAL_PER_CLASS:]), label))
    cat = lambda parts, dtype: torch.from_numpy(np.concatenate(parts).astype(dtype))
    return categories, cat(train_x, np.uint8), cat(train_y, np.int64), cat(val_x, np.uint8), cat(val_y, np.int64)


def to_input(rows: torch.Tensor) -> torch.Tensor:
    return rows.float().div_(255).view(-1, 1, 28, 28)


@torch.no_grad()
def evaluate(model, x, y, device) -> tuple[float, float]:
    model.eval()
    top1 = top3 = 0
    for start in range(0, len(x), 4096):
        logits = model(to_input(x[start:start + 4096].to(device)))
        target = y[start:start + 4096].to(device)
        best = logits.topk(3, 1).indices
        top1 += (best[:, 0] == target).sum().item()
        top3 += (best == target[:, None]).any(1).sum().item()
    return top1 / len(x), top3 / len(x)


def fold(conv: nn.Conv2d, bn: nn.BatchNorm2d):
    scale = bn.weight / torch.sqrt(bn.running_var + bn.eps)
    weight = conv.weight * scale[:, None, None, None]
    bias = (conv.bias - bn.running_mean) * scale + bn.bias
    return weight.detach(), bias.detach()


def export(model: SketchNet, categories, out: Path, sample_x: torch.Tensor):
    model = model.cpu().eval()
    tensors = {}
    for name, (conv, bn) in {"c1": (model.c1, model.b1), "c2": (model.c2, model.b2), "c3": (model.c3, model.b3)}.items():
        tensors[f"{name}.w"], tensors[f"{name}.b"] = fold(conv, bn)
    for name in ("fc1", "fc2"):
        layer = getattr(model, name)
        tensors[f"{name}.w"], tensors[f"{name}.b"] = layer.weight.detach(), layer.bias.detach()

    blobs, manifest, offset = [], [], 0
    for name, tensor in tensors.items():
        half = tensor.to(torch.float16).contiguous().numpy()
        blobs.append(half.tobytes())
        manifest.append({"name": name, "shape": list(half.shape), "offset": offset})
        offset += half.size
    out.mkdir(parents=True, exist_ok=True)
    (out / "model.bin").write_bytes(b"".join(blobs))
    (out / "model.json").write_text(json.dumps({"categories": categories, "tensors": manifest}))

    # The same forward pass with the float16 weights, to check the TypeScript one against.
    def forward(x):
        w = {k: v.to(torch.float16).float() for k, v in tensors.items()}
        for name in ("c1", "c2", "c3"):
            x = F.max_pool2d(F.relu(F.conv2d(x, w[f"{name}.w"], w[f"{name}.b"], padding=1)), 2)
        x = F.relu(F.linear(x.flatten(1), w["fc1.w"], w["fc1.b"]))
        return F.linear(x, w["fc2.w"], w["fc2.b"])

    with torch.no_grad():
        inputs = to_input(sample_x)
        logits = forward(inputs)
        reference = model(inputs)
    print("float16 vs float32 max logit diff:", (logits - reference).abs().max().item())
    (out / "test_vectors.json").write_text(json.dumps([
        {"input": x.flatten().tolist(), "logits": l.tolist()} for x, l in zip(inputs, logits)
    ]))


def main() -> None:
    data_dir, out = Path(sys.argv[1]), Path(sys.argv[2])
    epochs = int(sys.argv[3]) if len(sys.argv) > 3 else 8
    device = torch.device("mps" if torch.backends.mps.is_available() else "cpu")
    torch.manual_seed(0)

    categories, train_x, train_y, val_x, val_y = load(data_dir)
    print(f"{len(categories)} classes, {len(train_x)} train, {len(val_x)} val, device {device}", flush=True)
    train_x, train_y = train_x.to(device), train_y.to(device)

    model = SketchNet(len(categories)).to(device)
    steps = epochs * math.ceil(len(train_x) / BATCH)
    optimizer = torch.optim.AdamW(model.parameters(), lr=3e-3, weight_decay=1e-4)
    schedule = torch.optim.lr_scheduler.OneCycleLR(optimizer, max_lr=3e-3, total_steps=steps)

    for epoch in range(epochs):
        model.train()
        started = time.time()
        order = torch.randperm(len(train_x), device=device)
        total = 0.0
        for start in range(0, len(order), BATCH):
            index = order[start:start + BATCH]
            loss = F.cross_entropy(model(augment(to_input(train_x[index]))), train_y[index], label_smoothing=0.1)
            optimizer.zero_grad(set_to_none=True)
            loss.backward()
            optimizer.step()
            schedule.step()
            total += loss.item() * len(index)
        top1, top3 = evaluate(model, val_x, val_y, device)
        print(f"epoch {epoch + 1}: loss {total / len(order):.3f}, val top-1 {top1:.3f}, top-3 {top3:.3f}, "
              f"{time.time() - started:.0f} s", flush=True)

    picks = torch.arange(0, len(val_x), len(val_x) // 8)[:8]
    export(model, categories, out, val_x[picks])
    torch.save(model.state_dict(), out / "weights.pt")


if __name__ == "__main__":
    main()
