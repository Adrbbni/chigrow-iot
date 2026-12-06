"""Unit tests for ChiGrow HSV color segmentation and 3DGS multi-view de-duplication."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from src.color_segmentation import (  # noqa: E402
    classify_fruit_rgb,
    classify_leaf_rgb,
    rgb_to_hsv,
    summarize_leaf_distribution,
)
from src.deduplicate_3dgs import (  # noqa: E402
    Observation3D,
    deduplicate_multiview_fruits,
)


class TestChiliVisionPipeline(unittest.TestCase):
    def test_rgb_to_hsv_pure_red(self):
        h, s, v = rgb_to_hsv(220, 30, 30)
        self.assertTrue(h <= 10 or h >= 350)
        self.assertGreater(s, 80)
        self.assertGreater(v, 80)

    def test_fruit_three_classes(self):
        self.assertEqual(classify_fruit_rgb(220, 38, 38), "merah")
        self.assertEqual(classify_fruit_rgb(249, 115, 22), "hijauKemerahan")
        self.assertEqual(classify_fruit_rgb(22, 163, 74), "hijau")

    def test_leaf_four_classes(self):
        self.assertEqual(classify_leaf_rgb(22, 163, 74), "hijau")
        self.assertEqual(classify_leaf_rgb(165, 210, 50), "hijauKekuningan")
        self.assertEqual(classify_leaf_rgb(234, 195, 20), "kuning")
        self.assertEqual(classify_leaf_rgb(120, 75, 35), "coklat")

    def test_leaf_distribution_sums_to_100(self):
        pixels = [
            (22, 163, 74),
            (22, 163, 74),
            (165, 210, 50),
            (234, 195, 20),
        ]
        dist = summarize_leaf_distribution(pixels)
        self.assertEqual(sum(dist.values()), 100)
        self.assertEqual(dist["hijau"], 50)

    def test_3dgs_multiview_deduplication(self):
        # 15-view scan where the same ripe red chili is seen from 4 angles
        # and an occluded green chili is only visible from 1 back angle (192 deg)
        obs = [
            Observation3D(0, 10.0, 5.0, 42.0, "merah", 0.96),
            Observation3D(24, 10.4, 5.2, 41.8, "merah", 0.94),
            Observation3D(48, 9.8, 4.9, 42.3, "merah", 0.91),
            Observation3D(336, 10.2, 5.1, 42.1, "merah", 0.93),
            Observation3D(192, -8.5, 12.0, 36.0, "hijau", 0.89),
            Observation3D(216, 3.0, -4.0, 48.0, "hijauKemerahan", 0.92),
        ]
        counts = deduplicate_multiview_fruits(obs, merge_radius_cm=2.5)
        self.assertEqual(counts, {"hijau": 1, "hijauKemerahan": 1, "merah": 1})


if __name__ == "__main__":
    unittest.main()
