"""Multi-view 3D Gaussian Splatting (3DGS) spatial de-duplication for 360-degree scans."""

from __future__ import annotations
from dataclasses import dataclass
from math import sqrt
from typing import Dict, Iterable, List


@dataclass(frozen=True)
class Observation3D:
    """Projected 3D centroid of a segmented chili fruit from one camera angle."""

    angle_deg: int
    x_cm: float
    y_cm: float
    z_cm: float
    ripeness_class: str  # 'hijau' | 'hijauKemerahan' | 'merah'
    confidence: float


def _euclidean_dist(a: Observation3D, b: Observation3D) -> float:
    return sqrt(
        (a.x_cm - b.x_cm) ** 2
        + (a.y_cm - b.y_cm) ** 2
        + (a.z_cm - b.z_cm) ** 2
    )


def deduplicate_multiview_fruits(
    observations: Iterable[Observation3D],
    merge_radius_cm: float = 2.5,
    min_confidence: float = 0.65,
) -> Dict[str, int]:
    """
    Merge multi-angle detections belonging to the same 3D Gaussian fruit cluster
    so occluded fruits seen from partial angles are counted once without duplication.
    """
    filtered = [obs for obs in observations if obs.confidence >= min_confidence]
    filtered.sort(key=lambda o: o.confidence, reverse=True)

    clusters: List[Observation3D] = []
    for obs in filtered:
        if all(_euclidean_dist(obs, existing) > merge_radius_cm for existing in clusters):
            clusters.append(obs)

    summary = {"hijau": 0, "hijauKemerahan": 0, "merah": 0}
    for unique_fruit in clusters:
        if unique_fruit.ripeness_class in summary:
            summary[unique_fruit.ripeness_class] += 1
    return summary
