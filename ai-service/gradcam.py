import cv2
import numpy as np


def grad_cam(activations, head, class_idx, size=(224, 224)):
    """Grad-CAM on the last convolution, computed in closed form (no autograd needed).

    After the last conv, DenseNet-121 does: concat -> BatchNorm (norm5) -> ReLU -> global average
    pool -> Linear. For class c the gradient of the logit w.r.t. the conv output A[k, i, j] is therefore
        W[c, k] * s[k] * 1[s[k] * A[k, i, j] + b[k] > 0] / (H * W)
    with s = gamma / sqrt(var + eps) and b = beta - mean * s - exactly what loss.backward() gives.
    Returns the class activation map in 0..1, resized to size=(width, height).
    """
    a = activations.astype(np.float32)                                   # (C, H, W)
    s = head["bn_weight"] / np.sqrt(head["bn_var"] + head["bn_eps"])
    b = head["bn_bias"] - head["bn_mean"] * s
    relu_open = (a * s[:, None, None] + b[:, None, None]) > 0
    gradients = head["fc_weight"][class_idx][:, None, None] * s[:, None, None] * relu_open / (a.shape[1] * a.shape[2])

    weights = np.mean(gradients, axis=(1, 2))                            # global average pooling of the gradients
    cam = np.tensordot(weights, a, axes=1).astype(np.float32)
    cam = np.maximum(cam, 0)
    cam = cv2.resize(cam, size, interpolation=cv2.INTER_CUBIC)
    cam = cam - cam.min()
    if cam.max() > 0:
        cam = cam / cam.max()
    return np.clip(cam, 0, 1)


def heatmap_rgba(cam):
    """JET colour map whose alpha follows the activation, so it can be laid over the X-ray in the UI."""
    color = cv2.applyColorMap(np.uint8(255 * cam), cv2.COLORMAP_JET)          # BGR
    alpha = np.uint8(255 * np.clip(cam * 1.15, 0, 1) ** 1.2)
    return np.dstack([color, alpha])                                             # BGRA for cv2.imencode


def overlay_on(gray_bgr, cam, strength=0.45):
    """Static overlay (for the PDF / thumbnails)."""
    color = cv2.applyColorMap(np.uint8(255 * cam), cv2.COLORMAP_JET)
    a = (cam[..., None] * strength).astype(np.float32)
    return np.uint8(gray_bgr * (1 - a) + color * a)
