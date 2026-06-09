"""Shared utilities for training and evaluation."""

import torch
import numpy as np
import matplotlib.pyplot as plt
from pathlib import Path


def set_seed(seed: int = 42):
    import random
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)


def count_parameters(model: torch.nn.Module) -> int:
    return sum(p.numel() for p in model.parameters() if p.requires_grad)


def compute_class_weights(dataset) -> torch.Tensor:
    """
    Inverse-frequency weighting to handle class imbalance.
    Pass to nn.CrossEntropyLoss(weight=...).
    """
    from collections import Counter
    labels = [label for _, label in dataset.samples]
    counts = Counter(labels)
    n_classes = len(counts)
    total = sum(counts.values())
    weights = [total / (n_classes * counts[i]) for i in range(n_classes)]
    return torch.tensor(weights, dtype=torch.float)


def plot_training_curves(train_losses, val_losses, train_accs, val_accs, save_path: str = None):
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 4))

    ax1.plot(train_losses, label="Train Loss")
    ax1.plot(val_losses, label="Val Loss")
    ax1.set_title("Loss")
    ax1.set_xlabel("Epoch")
    ax1.legend()

    ax2.plot(train_accs, label="Train Acc")
    ax2.plot(val_accs, label="Val Acc")
    ax2.set_title("Accuracy")
    ax2.set_xlabel("Epoch")
    ax2.legend()

    plt.tight_layout()
    if save_path:
        Path(save_path).parent.mkdir(parents=True, exist_ok=True)
        plt.savefig(save_path, dpi=150)
        print(f"Saved training curves to {save_path}")
    plt.show()


def show_batch(loader, classes: list, n: int = 8):
    """Visualise a batch of images with their labels — sanity check."""
    images, labels = next(iter(loader))
    mean = torch.tensor([0.485, 0.456, 0.406]).view(3, 1, 1)
    std  = torch.tensor([0.229, 0.224, 0.225]).view(3, 1, 1)
    images = (images * std + mean).clamp(0, 1)

    fig, axes = plt.subplots(1, min(n, len(images)), figsize=(2 * n, 2.5))
    for ax, img, lbl in zip(axes, images[:n], labels[:n]):
        ax.imshow(img.permute(1, 2, 0).numpy())
        ax.set_title(classes[lbl], fontsize=8)
        ax.axis("off")
    plt.tight_layout()
    plt.show()
