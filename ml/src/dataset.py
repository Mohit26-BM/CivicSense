import os
from pathlib import Path
from torch.utils.data import Dataset
from torchvision import transforms
from PIL import Image


CLASSES = [
    "pothole",
    "waste_dumping",
    "broken_infrastructure",
    "waterlogging",
    "road_infrastructure",
    "other",
]

TRAIN_TRANSFORMS = transforms.Compose([
    transforms.Resize((256, 256)),
    transforms.RandomCrop(224),
    transforms.RandomHorizontalFlip(),
    transforms.ColorJitter(brightness=0.3, contrast=0.3, saturation=0.2),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
])

VAL_TRANSFORMS = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
])


class CivicDataset(Dataset):
    """
    Expects data directory structured as:
        data/processed/train/<class_name>/<image>.jpg
        data/processed/val/<class_name>/<image>.jpg
    """

    def __init__(self, root: str, split: str = "train"):
        self.root = Path(root) / split
        self.transform = TRAIN_TRANSFORMS if split == "train" else VAL_TRANSFORMS
        self.samples = []
        if not self.root.is_dir():
            raise FileNotFoundError(f"No images folder at {self.root}")

        for class_idx, class_name in enumerate(CLASSES):
            class_dir = self.root / class_name
            if not class_dir.exists():
                continue
            for img_path in sorted(class_dir.iterdir()):
                if img_path.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}:
                    self.samples.append((str(img_path), class_idx))

    def __len__(self):
        return len(self.samples)

    def __getitem__(self, idx):
        img_path, label = self.samples[idx]
        image = Image.open(img_path).convert("RGB")
        return self.transform(image), label
