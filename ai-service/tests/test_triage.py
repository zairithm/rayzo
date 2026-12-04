import pytest

from triage import compute_triage


def test_ut04_score_is_never_negative():
    # healthy film: only "No Finding" is high -> the raw weighted sum is negative
    score, level = compute_triage({"Atelectasis": 0.02, "Effusion": 0.01, "Pneumonia": 0.03, "No Finding": 0.97})
    assert score == 0.0
    assert level == "LOW"


@pytest.mark.parametrize("probs, expected", [
    ({"Pneumonia": 0.1, "Effusion": 0.1, "Atelectasis": 0.1, "No Finding": 0.8}, "LOW"),
    ({"Pneumonia": 0.7, "Effusion": 0.2, "Atelectasis": 0.1, "No Finding": 0.1}, "MEDIUM"),
    ({"Pneumonia": 0.95, "Effusion": 0.7, "Atelectasis": 0.4, "No Finding": 0.02}, "HIGH"),
    ({"Pneumonia": 1.0, "Effusion": 1.0, "Atelectasis": 0.9, "No Finding": 0.0}, "CRITICAL"),
])
def test_levels(probs, expected):
    score, level = compute_triage(probs)
    assert 0.0 <= score <= 1.0
    assert level == expected


def test_missing_and_unknown_labels_are_tolerated():
    score, level = compute_triage({"Pneumonia": 0.9, "Cardiomegaly": 0.99})
    assert score == 0.45
    assert level == "MEDIUM"


def test_score_is_monotonic_in_pneumonia():
    base = {"Effusion": 0.2, "Atelectasis": 0.2, "No Finding": 0.2}
    scores = [compute_triage({**base, "Pneumonia": p})[0] for p in (0.1, 0.4, 0.7, 1.0)]
    assert scores == sorted(scores)
