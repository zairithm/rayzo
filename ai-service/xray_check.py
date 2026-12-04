"""Cheap heuristic: does the upload look like a frontal chest X-ray?

This is NOT a trained classifier. It rejects the obvious wrong inputs (colour photos, screenshots,
blank / tiny images) and flags borderline ones. A real out-of-distribution detector would need a
model trained on non-X-ray images.

Signals (image reduced to 256x256 grey):
  hue spread     - X-rays are grey or a single tint (blue films); photos have many hues
  contrast       - X-rays are not flat
  symmetry       - a chest film is roughly left/right symmetric
  structure      - the mediastinum (centre) is brighter than the two lung fields
  saturation     - screenshots / documents are dominated by pure white or black
"""

import os

import cv2
import numpy as np

MODE = os.getenv("XRAY_CHECK", "strict").lower()   # strict | warn | off


def _metrics(rgb):
    rgb = np.asarray(rgb, dtype=np.float32)
    small = cv2.resize(rgb, (256, 256), interpolation=cv2.INTER_AREA)
    hsv = cv2.cvtColor(small.astype(np.uint8), cv2.COLOR_RGB2HSV)
    saturated = hsv[..., 1] > 60
    saturation = float(saturated.mean())
    if saturated.any():
        angles = hsv[..., 0][saturated].astype(np.float64) * 2 * np.pi / 180
        hue_spread = float(1 - abs(np.exp(1j * angles).mean()))
    else:
        hue_spread = 0.0

    gray = cv2.cvtColor(small.astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32)
    contrast = float(gray.std())

    left = gray[:, :128]
    right = np.fliplr(gray[:, 128:])
    symmetry = float(np.corrcoef(left.ravel(), right.ravel())[0, 1]) if contrast > 1 else 0.0

    band = gray[64:192]
    centre = float(band[:, 108:148].mean())
    lungs = float(np.concatenate([band[:, 40:96], band[:, 160:216]], axis=1).mean())
    structure = (centre - lungs) / (contrast + 1e-6)

    extremes = float(((gray < 8) | (gray > 247)).mean())
    h, w = rgb.shape[:2]
    return {
        "saturation": round(saturation, 3),
        "hue_spread": round(hue_spread, 3),
        "contrast": round(contrast, 2),
        "symmetry": round(symmetry, 3),
        "structure": round(float(structure), 3),
        "extremes": round(extremes, 3),
        "aspect": round(w / h, 3),
    }


def check_chest_xray(rgb):
    """Returns dict(ok, likely, score, reasons, warning, metrics). ok=False means reject."""
    if MODE == "off":
        return {"ok": True, "likely": True, "score": None, "reasons": [], "warning": None, "mode": MODE}

    m = _metrics(rgb)
    hard, soft = [], []

    if m["saturation"] > 0.08 and m["hue_spread"] > 0.2:
        hard.append("the image has many colours - X-rays are greyscale")
    elif m["saturation"] > 0.3:
        soft.append("the film is colour-tinted; the model was trained on greyscale images")
    if m["contrast"] < 18:
        hard.append("the image is almost uniform (no visible anatomy)")
    if not 0.55 <= m["aspect"] <= 1.8:
        hard.append("unusual shape for a chest film")
    if m["extremes"] > 0.6:
        hard.append("mostly pure white / black - looks like a document or screenshot")

    score = 1.0
    if m["symmetry"] < 0.35:
        score -= 0.35
        soft.append("not left/right symmetric like a frontal chest film")
    if m["structure"] < -0.15:
        score -= 0.25
        soft.append("no bright mediastinum between darker lung fields")
    if m["extremes"] > 0.35:
        score -= 0.2
    score -= 0.6 * len(hard)
    score = round(max(0.0, score), 2)

    reject = bool(hard) or score < 0.4
    reasons = hard + soft
    warning = None
    if not reject and soft:
        warning = "Image check: " + "; ".join(soft) + ". Make sure this is a frontal (PA/AP) chest X-ray."

    ok = not (reject and MODE == "strict")
    if reject and MODE != "strict":
        warning = "This may not be a chest X-ray (" + "; ".join(reasons) + "). Results are unreliable."
    return {"ok": ok, "likely": not reject, "score": score, "reasons": reasons,
            "warning": warning, "metrics": m, "mode": MODE}
