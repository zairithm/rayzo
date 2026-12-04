import os

import torch
import torch.nn as nn
from torchvision import models

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.getenv("MODEL_PATH", os.path.join(BASE_DIR, "models", "best_model.pth"))
# Fallback download location used by the original project, only needed if the weights file is missing.
MODEL_URL = "https://drive.google.com/file/d/16hGq39rB4VDZ-ivWRh3EKmVP8Mm14A4e/view?usp=sharing"

LABELS = ["Atelectasis", "Effusion", "Pneumonia", "No Finding"]


def download_model():
    if os.path.exists(MODEL_PATH):
        return
    os.makedirs(os.path.dirname(MODEL_PATH), exist_ok=True)
    import gdown  # only needed when the weights are not bundled
    gdown.download(MODEL_URL, MODEL_PATH, quiet=False, fuzzy=True)


def load_model():
    download_model()
    model = models.densenet121(weights=None)
    model.classifier = nn.Linear(1024, 4)
    model.load_state_dict(torch.load(MODEL_PATH, map_location=DEVICE, weights_only=False))
    model.to(DEVICE)
    model.eval()
    return model
