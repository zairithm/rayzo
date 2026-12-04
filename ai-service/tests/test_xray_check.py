import numpy as np

from conftest import synthetic_chest
from xray_check import check_chest_xray


def test_grey_chest_film_passes(chest):
    r = check_chest_xray(chest)
    assert r["ok"] and r["likely"], r


def test_blue_tinted_film_passes_with_a_warning():
    r = check_chest_xray(synthetic_chest(tint=(0.35, 0.85, 1.0)))
    assert r["ok"], r
    assert r["warning"] and "tinted" in r["warning"]


def test_colour_photo_is_rejected(photo):
    r = check_chest_xray(photo)
    assert not r["ok"]
    assert any("colours" in x for x in r["reasons"])


def test_blank_image_is_rejected():
    r = check_chest_xray(np.full((400, 400, 3), 128, np.uint8))
    assert not r["ok"]


def test_document_like_image_is_rejected():
    img = np.full((600, 450, 3), 255, np.uint8)
    img[::20, :, :] = 0
    r = check_chest_xray(img)
    assert not r["ok"]


def test_panorama_is_rejected(chest):
    wide = np.concatenate([chest] * 3, axis=1)
    r = check_chest_xray(wide)
    assert not r["ok"]
