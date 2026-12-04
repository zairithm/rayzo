import cv2
import numpy as np
import torch


class GradCAM:
    """Grad-CAM on the last convolution layer of the model."""

    def __init__(self, model):
        self.model = model
        self.model.eval()
        self.gradients = None
        self.activations = None

        # Automatically hook the LAST convolution layer
        for module in reversed(list(self.model.modules())):
            if isinstance(module, torch.nn.Conv2d):
                module.register_forward_hook(self.forward_hook)
                module.register_full_backward_hook(self.backward_hook)
                break

    def forward_hook(self, module, input, output):
        self.activations = output

    def backward_hook(self, module, grad_input, grad_output):
        self.gradients = grad_output[0]

    def generate(self, input_tensor, class_idx, size=(224, 224)):
        """Returns the class activation map in 0..1, resized to size=(width, height)."""
        output = self.model(input_tensor)
        self.model.zero_grad()
        output[:, class_idx].backward()

        gradients = self.gradients[0].cpu().detach().numpy()
        activations = self.activations[0].cpu().detach().numpy()

        # Global average pooling of the gradients -> channel weights
        weights = np.mean(gradients, axis=(1, 2))
        cam = np.tensordot(weights, activations, axes=1).astype(np.float32)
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
