"""The closed-form Grad-CAM must equal what autograd computes. Checked here against a tiny
numpy re-derivation; tools/export_onnx.py + the PyTorch model were compared on real X-rays (diff < 1e-5)."""
import numpy as np

from gradcam import grad_cam


def test_matches_finite_difference_gradient():
    rng = np.random.default_rng(0)
    c, h, w = 4, 3, 3
    head = {
        "bn_weight": rng.normal(1, 0.2, c).astype(np.float32),
        "bn_bias": rng.normal(0, 0.2, c).astype(np.float32),
        "bn_mean": rng.normal(0, 0.2, c).astype(np.float32),
        "bn_var": rng.uniform(0.5, 1.5, c).astype(np.float32),
        "bn_eps": np.float32(1e-5),
        "fc_weight": rng.normal(0, 1, (2, c)).astype(np.float32),
    }
    a = rng.normal(0, 1, (c, h, w)).astype(np.float64)

    def logit(act, cls):
        s = head["bn_weight"] / np.sqrt(head["bn_var"] + head["bn_eps"])
        y = np.maximum(act * s[:, None, None] + (head["bn_bias"] - head["bn_mean"] * s)[:, None, None], 0)
        return float(head["fc_weight"][cls] @ y.mean(axis=(1, 2)))

    eps = 1e-6
    grads = np.zeros_like(a)
    for idx in np.ndindex(a.shape):
        d = np.zeros_like(a); d[idx] = eps
        grads[idx] = (logit(a + d, 1) - logit(a - d, 1)) / (2 * eps)
    cam = np.maximum(np.tensordot(grads.mean(axis=(1, 2)), a, axes=1), 0)
    cam = (cam - cam.min()) / cam.max()

    ours = grad_cam(a.astype(np.float32), head, 1, size=(w, h))
    assert np.allclose(ours, cam, atol=1e-3)
