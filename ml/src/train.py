import torch
import torch.nn as nn
from torch.utils.data import DataLoader
from pathlib import Path
import yaml
import argparse
from ml.src.dataset import CivicDataset
from ml.src.model import build_model
from ml.src.utils import set_seed, count_parameters, compute_class_weights, plot_training_curves


def train(config_path: str):
    with open(config_path) as f:
        cfg = yaml.safe_load(f)

    set_seed(cfg.get("seed", 42))
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Training on: {device}")

    # Data
    train_ds = CivicDataset(cfg["data_dir"], split="train")
    val_ds   = CivicDataset(cfg["data_dir"], split="val")
    train_loader = DataLoader(train_ds, batch_size=cfg["batch_size"], shuffle=True,  num_workers=2, pin_memory=True)
    val_loader   = DataLoader(val_ds,   batch_size=cfg["batch_size"], shuffle=False, num_workers=2, pin_memory=True)

    print(f"Train: {len(train_ds)} | Val: {len(val_ds)}")

    # Model
    model = build_model(pretrained=True).to(device)
    print(f"Trainable parameters: {count_parameters(model):,}")

    # Class-weighted loss to handle imbalanced data
    class_weights = compute_class_weights(train_ds).to(device)
    criterion = nn.CrossEntropyLoss(weight=class_weights)

    optimizer = torch.optim.AdamW(model.parameters(), lr=cfg["lr"], weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=cfg["epochs"])

    save_path = Path(cfg["save_dir"]) / "efficientnet_civic.pt"
    save_path.parent.mkdir(parents=True, exist_ok=True)

    best_val_acc = 0.0
    train_losses, val_losses, train_accs, val_accs = [], [], [], []

    for epoch in range(cfg["epochs"]):
        # --- Train ---
        model.train()
        running_loss, correct, total = 0.0, 0, 0
        for images, labels in train_loader:
            images, labels = images.to(device), labels.to(device)
            optimizer.zero_grad()
            outputs = model(images)
            loss = criterion(outputs, labels)
            loss.backward()
            optimizer.step()
            running_loss += loss.item()
            correct += (outputs.argmax(1) == labels).sum().item()
            total += labels.size(0)
        scheduler.step()

        # --- Validate ---
        model.eval()
        val_loss, val_correct, val_total = 0.0, 0, 0
        with torch.no_grad():
            for images, labels in val_loader:
                images, labels = images.to(device), labels.to(device)
                outputs = model(images)
                val_loss += criterion(outputs, labels).item()
                val_correct += (outputs.argmax(1) == labels).sum().item()
                val_total += labels.size(0)

        t_loss = running_loss / len(train_loader)
        v_loss = val_loss / len(val_loader)
        t_acc  = correct / total
        v_acc  = val_correct / val_total

        train_losses.append(t_loss)
        val_losses.append(v_loss)
        train_accs.append(t_acc)
        val_accs.append(v_acc)

        print(
            f"Epoch {epoch+1:>3}/{cfg['epochs']} | "
            f"Loss {t_loss:.4f}/{v_loss:.4f} | "
            f"Acc  {t_acc:.3f}/{v_acc:.3f}"
        )

        if v_acc > best_val_acc:
            best_val_acc = v_acc
            torch.save(model.state_dict(), save_path)
            print(f"  -> Saved best model (val_acc={v_acc:.3f})")

    print(f"\nBest val accuracy: {best_val_acc:.3f}")
    print(f"Model saved to: {save_path}")

    plot_training_curves(
        train_losses, val_losses, train_accs, val_accs,
        save_path=str(Path(cfg["save_dir"]).parent / "results" / "training_curves.png"),
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--config", default="ml/configs/train_config.yaml")
    args = parser.parse_args()
    train(args.config)
