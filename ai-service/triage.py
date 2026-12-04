"""Triage score and priority from the four sigmoid probabilities.

UT-04 fix: the weighted sum can be negative (No Finding carries a negative weight), which made the
score meaningless and broke the u8 value stored on chain. The score is now clamped to 0..1, unknown
labels are ignored and missing labels count as 0. A CRITICAL level was added for very high scores.
"""

WEIGHTS = {
    "Pneumonia": 0.5,
    "Effusion": 0.3,
    "Atelectasis": 0.2,
    "No Finding": -0.5,
}

CRITICAL_AT = 0.8
HIGH_AT = 0.6
MEDIUM_AT = 0.3


def compute_triage(probabilities):
    raw = sum(float(probabilities.get(label, 0.0)) * weight for label, weight in WEIGHTS.items())
    score = min(1.0, max(0.0, raw))

    if score > CRITICAL_AT:
        level = "CRITICAL"
    elif score > HIGH_AT:
        level = "HIGH"
    elif score > MEDIUM_AT:
        level = "MEDIUM"
    else:
        level = "LOW"

    return round(score, 3), level
