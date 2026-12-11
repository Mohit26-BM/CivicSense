import torch
from torch.utils.data import DataLoader
from sklearn.metrics import classification_report, confusion_matrix
import seaborn as sns
import matplotlib.pyplot as plt
import numpy as np
from ml.src.dataset import CivicDataset, CLASSES
from ml.src.model import build_model, load_checkpoint
import argparse
from pathlib import Path


def evaluate(model_path: str, data_dir: str, split: str = "test"):
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    model = build_model(pretrained=False)
    model = load_checkpoint(model, model_path, device)
    model.to(device)
    model.eval()

    val_ds = CivicDataset(data_dir, split=split)
    val_loader = DataLoader(val_ds, batch_size=32, num_workers=2)

    all_preds, all_labels = [], []
    with torch.no_grad():
        for images, labels in val_loader:
            images = images.to(device)
            preds = model(images).argmax(1).cpu().numpy()
            all_preds.extend(preds)
            all_labels.extend(labels.numpy())

    print("\nClassification Report:")
    print(classification_report(all_labels, all_preds, target_names=CLASSES))

    # Confusion matrix
    cm = confusion_matrix(all_labels, all_preds)
    plt.figure(figsize=(8, 6))
    sns.heatmap(cm, annot=True, fmt="d", xticklabels=CLASSES, yticklabels=CLASSES, cmap="Greens")
    plt.title("Confusion Matrix")
    plt.ylabel("True Label")
    plt.xlabel("Predicted Label")
    plt.tight_layout()
    Path("ml/results").mkdir(parents=True, exist_ok=True)
    plt.savefig("ml/results/confusion_matrix.png", dpi=150)
    print("Confusion matrix saved to ml/results/confusion_matrix.png")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", default="ml/models/efficientnet_civic.pt")
    parser.add_argument("--data", default="ml/data/processed")
    parser.add_argument("--split", default="test", choices=["val", "test"])
    args = parser.parse_args()
    evaluate(args.model, args.data, args.split)
