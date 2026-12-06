"""HSV/RGB segmentation for chili fruits (3 classes) and chili leaves (4 classes)."""

from __future__ import annotations
from typing import Dict, Iterable, Tuple


def rgb_to_hsv(r: int, g: int, b: int) -> Tuple[float, float, float]:
    """Convert 8-bit RGB (0..255) to HSV (H: 0..360 deg, S: 0..100%, V: 0..100%)."""
    rn, gn, bn = r / 255.0, g / 255.0, b / 255.0
    cmax = max(rn, gn, bn)
    cmin = min(rn, gn, bn)
    delta = cmax - cmin

    if delta == 0:
        h = 0.0
    elif cmax == rn:
        h = 60.0 * (((gn - bn) / delta) % 6)
    elif cmax == gn:
        h = 60.0 * (((bn - rn) / delta) + 2)
    else:
        h = 60.0 * (((rn - gn) / delta) + 4)

    if h < 0:
        h += 360.0

    s = 0.0 if cmax == 0 else (delta / cmax) * 100.0
    v = cmax * 100.0
    return round(h, 2), round(s, 2), round(v, 2)


def classify_fruit_rgb(r: int, g: int, b: int) -> str:
    """Classify segmented chili fruit pixel into 3 ripeness classes."""
    h, s, v = rgb_to_hsv(r, g, b)
    if (h <= 14.0 or h >= 345.0) and s >= 50.0 and v >= 35.0:
        return "merah"
    if 15.0 <= h <= 37.0 and s >= 50.0 and v >= 40.0:
        return "hijauKemerahan"
    return "hijau"


def classify_leaf_rgb(r: int, g: int, b: int) -> str:
    """Classify segmented chili leaf pixel into 4 health classes."""
    h, s, v = rgb_to_hsv(r, g, b)
    if 12.0 <= h <= 37.0 and v <= 58.0:
        return "coklat"
    if 38.0 <= h <= 62.0 and s >= 40.0 and v > 58.0:
        return "kuning"
    if 62.0 < h <= 95.0 and s >= 30.0:
        return "hijauKekuningan"
    return "hijau"


def summarize_leaf_distribution(pixels: Iterable[Tuple[int, int, int]]) -> Dict[str, int]:
    """Compute percentage distribution across 4 leaf health classes summing to 100%."""
    counts = {"hijau": 0, "hijauKekuningan": 0, "kuning": 0, "coklat": 0}
    total = 0
    for r, g, b in pixels:
        cls = classify_leaf_rgb(r, g, b)
        counts[cls] += 1
        total += 1

    if total == 0:
        return {"hijau": 100, "hijauKekuningan": 0, "kuning": 0, "coklat": 0}

    p_h = round((counts["hijau"] / total) * 100)
    p_hk = round((counts["hijauKekuningan"] / total) * 100)
    p_k = round((counts["kuning"] / total) * 100)
    p_c = max(0, 100 - (p_h + p_hk + p_k))
    return {
        "hijau": p_h,
        "hijauKekuningan": p_hk,
        "kuning": p_k,
        "coklat": p_c,
    }
