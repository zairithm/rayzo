"""End-to-end tests of the FastAPI app. They load the real model weights, so they are skipped when
models/best_model.pth is not present (e.g. in a fresh clone before the weights are downloaded)."""
import base64
import io
import os

import numpy as np
import pytest
from PIL import Image

from conftest import colourful_photo, synthetic_chest

WEIGHTS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "models", "best_model.pth")
pytestmark = pytest.mark.skipif(not os.path.exists(WEIGHTS), reason="model weights not downloaded")

os.environ.setdefault("USE_OLLAMA", "false")


@pytest.fixture(scope="module")
def client():
    from fastapi.testclient import TestClient
    import app as service
    return TestClient(service.app)


def png(rgb):
    buf = io.BytesIO()
    Image.fromarray(rgb).save(buf, format="PNG")
    return buf.getvalue()


def test_health(client):
    assert client.get("/health").json()["status"] == "ok"


def test_predict_returns_scores_and_full_size_heatmap(client):
    img = synthetic_chest(width=600, height=480)
    r = client.post("/predict", files={"file": ("chest.png", png(img), "image/png")})
    assert r.status_code == 200, r.text
    body = r.json()
    assert set(body["probabilities"]) == {"Atelectasis", "Effusion", "Pneumonia", "No Finding"}
    assert 0.0 <= body["triage_score"] <= 1.0
    va = body["visual_analysis"]
    assert (va["heatmap_width"], va["heatmap_height"]) == (600, 480)
    heat = Image.open(io.BytesIO(base64.b64decode(va["heatmap"])))
    assert heat.size == (600, 480) and heat.mode == "RGBA"
    assert body["input_check"]["likely"] is True


def test_predict_rejects_a_photo(client):
    r = client.post("/predict", files={"file": ("cat.png", png(colourful_photo()), "image/png")})
    assert r.status_code == 422
    assert "chest X-ray" in r.json()["detail"]


def test_predict_rejects_garbage(client):
    r = client.post("/predict", files={"file": ("x.jpg", b"not an image", "image/jpeg")})
    assert r.status_code == 400
