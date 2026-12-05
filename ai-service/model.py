"""DenseNet-121 chest X-ray classifier, run with ONNX Runtime (no PyTorch needed at runtime).

models/rayzo.onnx is exported from models/best_model.pth by tools/export_onnx.py. Besides the logits it
returns the output of the last convolution, which gradcam.py uses to build the heatmap.
"""
import os

import numpy as np
import onnxruntime as ort
from PIL import Image

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.getenv("MODEL_PATH", os.path.join(BASE_DIR, "models", "rayzo.onnx"))
HEAD_PATH = os.getenv("GRADCAM_HEAD_PATH", os.path.join(BASE_DIR, "models", "gradcam_head.npz"))

LABELS = ["Atelectasis", "Effusion", "Pneumonia", "No Finding"]

# Same preprocessing as training: Resize(224, 224) -> ToTensor -> Normalize([0.485], [0.229])
INPUT_SIZE = 224
MEAN = 0.485
STD = 0.229


def preprocess(image: Image.Image) -> np.ndarray:
    """RGB PIL image -> float32 tensor of shape (1, 3, 224, 224)."""
    resized = image.convert("RGB").resize((INPUT_SIZE, INPUT_SIZE), Image.BILINEAR)
    x = np.asarray(resized, dtype=np.float32) / 255.0
    x = (x - MEAN) / STD
    return np.ascontiguousarray(x.transpose(2, 0, 1)[None])


def sigmoid(z):
    return 1.0 / (1.0 + np.exp(-z))


class XrayModel:
    def __init__(self, model_path=MODEL_PATH, head_path=HEAD_PATH):
        opts = ort.SessionOptions()
        # small free-tier machines: keep memory and threads modest
        opts.intra_op_num_threads = int(os.getenv("ORT_THREADS", "2"))
        opts.inter_op_num_threads = 1
        opts.enable_cpu_mem_arena = False
        opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        self.session = ort.InferenceSession(model_path, opts, providers=["CPUExecutionProvider"])
        self.input_name = self.session.get_inputs()[0].name
        self.head = dict(np.load(head_path))

    def run(self, tensor):
        """Returns (probabilities[4], last_conv activations[C, 7, 7])."""
        logits, last_conv = self.session.run(None, {self.input_name: tensor})
        return sigmoid(logits[0].astype(np.float64)), last_conv[0]


def load_model():
    return XrayModel()
