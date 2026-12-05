"""One-off conversion of models/best_model.pth (PyTorch) to models/rayzo.onnx + models/gradcam_head.npz.

The service itself does not need PyTorch: it runs the ONNX file with onnxruntime and computes Grad-CAM
in numpy from the head parameters saved here. Run this only after retraining:

    pip install torch torchvision onnx
    python tools/export_onnx.py
"""
import os
import sys

import numpy as np
import torch
import torch.nn as nn
from torchvision import models

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "models", "best_model.pth")
ONNX_OUT = os.path.join(ROOT, "models", "rayzo.onnx")
HEAD_OUT = os.path.join(ROOT, "models", "gradcam_head.npz")


class WithLastConv(nn.Module):
    """DenseNet-121 that also returns the output of its last convolution (the Grad-CAM layer)."""

    def __init__(self, net):
        super().__init__()
        self.net = net
        self._act = None
        net.features.denseblock4.denselayer16.conv2.register_forward_hook(self._keep)

    def _keep(self, module, inputs, output):
        self._act = output

    def forward(self, x):
        logits = self.net(x)
        return logits, self._act


def main():
    net = models.densenet121(weights=None)
    net.classifier = nn.Linear(1024, 4)
    net.load_state_dict(torch.load(SRC, map_location="cpu", weights_only=False))
    net.eval()

    # Sanity check: the hooked layer really is the last Conv2d (the one the PyTorch Grad-CAM used).
    last_conv = [m for m in net.modules() if isinstance(m, nn.Conv2d)][-1]
    assert last_conv is net.features.denseblock4.denselayer16.conv2

    wrapped = WithLastConv(net).eval()
    dummy = torch.randn(1, 3, 224, 224)
    torch.onnx.export(
        wrapped, dummy, ONNX_OUT,
        input_names=["image"], output_names=["logits", "last_conv"],
        opset_version=17, dynamo=False,
    )

    # Everything after the last conv is linear except ReLU, so its gradient can be computed exactly:
    # concat -> norm5 (BatchNorm, eval) -> ReLU -> global average pool -> Linear.
    # The last conv's 32 channels are the last 32 of the 1024 concatenated channels.
    n = last_conv.out_channels
    bn = net.features.norm5
    np.savez(
        HEAD_OUT,
        bn_weight=bn.weight.detach().numpy()[-n:],
        bn_bias=bn.bias.detach().numpy()[-n:],
        bn_mean=bn.running_mean.numpy()[-n:],
        bn_var=bn.running_var.numpy()[-n:],
        bn_eps=np.float32(bn.eps),
        fc_weight=net.classifier.weight.detach().numpy()[:, -n:],
    )
    print("wrote", ONNX_OUT, os.path.getsize(ONNX_OUT) // 1024, "KB and", HEAD_OUT)


if __name__ == "__main__":
    sys.exit(main())
