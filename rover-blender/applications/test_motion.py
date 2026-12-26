"""Run with: python -m unittest discover -s rover-blender/applications -p test_motion.py"""
import math
import unittest

import motion


class ApplicationMotionTests(unittest.TestCase):
    def test_obstacle_stop_is_in_front_of_block_and_wheels_stop(self):
        a, b = motion.sample("avoid", 1.0), motion.sample("avoid", 1.3)
        self.assertEqual((a["x"], a["y"], a["yaw"]), (b["x"], b["y"], b["yaw"]))
        self.assertEqual(motion.wheel_step(a, b), (0, 0))
        self.assertEqual(motion.range_cm(a), 8)
        self.assertIn("STOP", motion.readout("avoid", a))

    def test_pivot_counterrotates_wheels_without_sliding(self):
        a, b = motion.sample("avoid", 1.5), motion.sample("avoid", 1.7)
        self.assertEqual((a["x"], a["y"]), (b["x"], b["y"]))
        left, right = motion.wheel_step(a, b)
        self.assertGreater(left, 0)
        self.assertAlmostEqual(left, -right)

    def test_entire_avoidance_route_clears_block_including_pivots(self):
        # Separating-axis test for a conservative 180 x 230 mm rover footprint
        # against the actual 100 x 130 mm block, at 1/240-second intervals.
        ox, oy, width, depth, _ = motion.OBSTACLE
        obstacle = [(ox + x * width / 2, oy + y * depth / 2) for x, y in ((-1,-1),(1,-1),(1,1),(-1,1))]
        for i in range(round(motion.DURATION * 240) + 1):
            s = motion.sample("avoid", i / 240)
            c, d = math.cos(s["yaw"]), math.sin(s["yaw"])
            rover = [(s["x"] + c * x - d * y, s["y"] + d * x + c * y) for x,y in ((-.09,-.115),(.09,-.115),(.09,.115),(-.09,.115))]
            separate = False
            for ax, ay in ((1,0),(0,1),(c,d),(-d,c)):
                r = [x * ax + y * ay for x,y in rover]
                o = [x * ax + y * ay for x,y in obstacle]
                if max(r) < min(o) or max(o) < min(r):
                    separate = True
                    break
            self.assertTrue(separate, f"Collision at {i / 240:.3f}s")

    def test_environment_samples_at_three_stationary_points_before_csv(self):
        for start, index in ((0,1),(2.3,2),(5.05,3)):
            a, b = motion.sample("env", start + .2), motion.sample("env", start + .95)
            self.assertEqual((a["x"], a["y"]), motion.STATIONS[index - 1])
            self.assertEqual((a["x"], a["y"], a["yaw"]), (b["x"], b["y"], b["yaw"]))
            self.assertEqual(motion.wheel_step(a, b), (0, 0))
            self.assertNotIn("CSV", motion.readout("env", a))
            self.assertIn(f"CSV {index:02}", motion.readout("env", b))

    def test_routes_close_without_teleport_or_heading_jump(self):
        for kind in ("avoid", "env"):
            a, b = motion.sample(kind, 0), motion.sample(kind, motion.DURATION)
            self.assertAlmostEqual(a["x"], b["x"])
            self.assertAlmostEqual(a["y"], b["y"])
            self.assertAlmostEqual(math.sin(a["yaw"]), math.sin(b["yaw"]))
            self.assertAlmostEqual(math.cos(a["yaw"]), math.cos(b["yaw"]))


if __name__ == "__main__":
    unittest.main()
