import os
import sys

import numpy as np
import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def synthetic_chest(width=512, height=560, tint=None):
    """Grey, left/right symmetric image with a bright mediastinum and two darker lung fields."""
    y, x = np.mgrid[0:height, 0:width].astype(np.float32)
    img = np.full((height, width), 170, np.float32)
    for cx in (0.3 * width, 0.7 * width):
        lung = ((x - cx) / (0.16 * width)) ** 2 + ((y - 0.5 * height) / (0.3 * height)) ** 2 < 1
        img[lung] = 60
    img[:, int(0.45 * width):int(0.55 * width)] = 220
    for k in range(8):                                     # ribs
        img[int(height * (0.25 + 0.06 * k)):int(height * (0.25 + 0.06 * k)) + 6, :] += 25
    img = np.clip(img + np.random.default_rng(0).normal(0, 6, img.shape), 0, 255).astype(np.uint8)
    rgb = np.dstack([img] * 3)
    if tint is not None:
        rgb = np.clip(rgb.astype(np.float32) * np.array(tint, np.float32), 0, 255).astype(np.uint8)
    return rgb


def colourful_photo(width=400, height=400):
    rng = np.random.default_rng(1)
    blocks = rng.integers(0, 255, (8, 8, 3), dtype=np.uint8)
    return np.kron(blocks, np.ones((height // 8, width // 8, 1), dtype=np.uint8))


@pytest.fixture
def chest():
    return synthetic_chest()


@pytest.fixture
def photo():
    return colourful_photo()
