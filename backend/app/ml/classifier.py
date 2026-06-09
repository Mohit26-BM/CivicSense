import torch
import torchvision.transforms as transforms
from torchvision import models
from PIL import Image
import io
from app.core.config import settings


class CivicClassifier:
    def __init__(self):
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.classes = settings.MODEL_CLASSES
        self.model = self._load_model()
        self.transform = transforms.Compose([
            transforms.Resize((224, 224)),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406],
                                 std=[0.229, 0.224, 0.225]),
        ])

    def _load_model(self):
        model = models.efficientnet_b0(weights=None)
        model.classifier[1] = torch.nn.Linear(
            model.classifier[1].in_features, len(self.classes)
        )
        try:
            model.load_state_dict(
                torch.load(settings.MODEL_PATH, map_location=self.device)
            )
            print(f"Model loaded from {settings.MODEL_PATH}")
        except FileNotFoundError:
            print("WARNING: model weights not found — using random weights (train first)")
        model.to(self.device)
        model.eval()
        return model

    def predict(self, image_bytes: bytes) -> dict:
        image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        tensor = self.transform(image).unsqueeze(0).to(self.device)

        with torch.no_grad():
            logits = self.model(tensor)
            probs = torch.softmax(logits, dim=1)[0]

        scores = {cls: round(probs[i].item(), 4) for i, cls in enumerate(self.classes)}
        predicted_class = max(scores, key=scores.get)
        confidence = scores[predicted_class]

        return {
            "category": predicted_class,
            "confidence": confidence,
            "all_scores": scores,
        }


# Singleton loaded once at startup
classifier = CivicClassifier()
