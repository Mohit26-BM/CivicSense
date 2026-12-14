"""Tests use a throwaway SQLite file, a stub classifier and a fake image store."""

import io
import os
import tempfile

import pytest
import torch
from torchvision import models

_dir = tempfile.mkdtemp()
_weights = os.path.join(_dir, "weights.pt")
_model = models.efficientnet_b0(weights=None)
_model.classifier[1] = torch.nn.Linear(_model.classifier[1].in_features, 6)
torch.save(_model.state_dict(), _weights)

# Set before the app is imported, so a real .env is never used.
os.environ.update(
    DATABASE_URL=f"sqlite:///{_dir}/test.db",
    CLOUDINARY_CLOUD_NAME="test",
    CLOUDINARY_API_KEY="test",
    CLOUDINARY_API_SECRET="test",
    SECRET_KEY="test-secret-key-" + "x" * 32,
    MODEL_PATH=_weights,
    ALLOWED_ORIGINS='["http://localhost:5173"]',
    DEBUG="false",
)

from fastapi.testclient import TestClient  # noqa: E402
from PIL import Image  # noqa: E402

from app.api.routes import reports  # noqa: E402
from app.db.database import Base, SessionLocal, engine  # noqa: E402
from app.db.models import User  # noqa: E402
from app.main import app  # noqa: E402
from app.services import limits  # noqa: E402


def photo(colour=(200, 30, 30), fmt="JPEG", size=(300, 300), **save):
    buffer = io.BytesIO()
    Image.new("RGB", size, colour).save(buffer, fmt, **save)
    return buffer.getvalue()


@pytest.fixture
def model_says(monkeypatch):
    """Choose what the classifier answers."""
    answer = {"category": "pothole", "confidence": 0.95, "all_scores": {}}
    monkeypatch.setattr(reports.classifier, "predict", lambda data: dict(answer))
    return answer


@pytest.fixture
def client(monkeypatch, model_says):
    monkeypatch.setattr(reports, "upload_image", lambda data, folder: "https://images.example/x.jpg")
    monkeypatch.setattr("app.api.routes.admin.upload_image", lambda data, folder: "https://images.example/after.jpg")
    limits.clear()
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    return TestClient(app)


@pytest.fixture
def user(client):
    return sign_up(client, "alice")


@pytest.fixture
def admin(client):
    headers = sign_up(client, "boss")
    with SessionLocal() as db:
        db.query(User).filter(User.username == "boss").one().is_admin = True
        db.commit()
    return headers


def sign_up(client, name):
    account = {"username": name, "email": f"{name}@example.com", "password": "long-enough-1"}
    assert client.post("/api/auth/register", json=account).status_code == 201
    token = client.post("/api/auth/login", json=account).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def report(client, headers, data=None, image=None, **fields):
    form = {"latitude": "28.61", "longitude": "77.21", **fields}
    files = {"image": ("p.jpg", image if image is not None else photo(), "image/jpeg")}
    return client.post("/api/reports/", data=form, files=files, headers=headers)
