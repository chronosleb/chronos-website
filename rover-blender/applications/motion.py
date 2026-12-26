"""Application-specific authored motion, independent of Blender and rendering.

Positions are metres, headings rotate the rover's local forward axis (-Y).
The demonstrations illustrate control sequences; they are not hardware tests.
"""
import math
from dataclasses import dataclass

DURATION = 8.0
FPS = 16
FRAMES = round(DURATION * FPS)
# The rover's own measures: half the distance between its wheels, its wheels, and
# how far in front of its middle the ultrasonic sensor's face is.
HALF_TRACK = 0.0655
WHEEL_RADIUS = 0.0325
SENSOR_FACE = 0.108
OBSTACLE = (0.0, 0.0, 0.10, 0.13, 0.12)
STATIONS = ((-0.20, -0.13), (0.20, -0.13), (0.0, 0.20))
VALUES = (
    "22.4 °C, 48 % RH, 410 ppm gas, 320 lx",
    "23.1 °C, 46 % RH, 426 ppm gas, 365 lx",
    "22.8 °C, 47 % RH, 418 ppm gas, 540 lx",
)
P = math.pi


@dataclass(frozen=True)
class Segment:
    end: float
    point: tuple
    yaw: float
    phase: str
    station: int = 0


# The obstacle is directly ahead, not merely beside a circular route. Stop
# with 8 cm between the ultrasonic sensor face and the actual block face,
# pivot left, pass above the block, then return outside the blocked corridor.
AVOID_START = ((-0.35, 0.0), P / 2)
AVOID = (
    Segment(0.85, (-0.238, 0.00), P / 2, "approaching"),
    Segment(1.40, (-0.238, 0.00), P / 2, "obstacle-detected"),
    Segment(1.85, (-0.238, 0.00), P, "turning-left"),
    Segment(2.50, (-0.238, 0.22), P, "detouring"),
    Segment(2.85, (-0.238, 0.22), P / 2, "turning-right"),
    Segment(4.00, (0.25, 0.22), P / 2, "passing-obstacle"),
    Segment(4.35, (0.25, 0.22), 0.0, "turning-right"),
    Segment(5.25, (0.25, -0.23), 0.0, "route-clear"),
    Segment(5.60, (0.25, -0.23), -P / 2, "turning-right"),
    Segment(6.70, (-0.35, -0.23), -P / 2, "returning"),
    Segment(7.05, (-0.35, -0.23), -P, "turning-right"),
    Segment(7.65, (-0.35, 0.00), -P, "returning"),
    Segment(8.00, (-0.35, 0.00), -3 * P / 2, "turning-right"),
)

BC_YAW = math.atan2(0.33, -0.20) + P / 2
CA_YAW = math.atan2(-0.33, -0.20) + P / 2 + 2 * P
ENV_START = (STATIONS[0], P / 2)
ENV = (
    Segment(1.20, STATIONS[0], P / 2, "sampling", 1),
    Segment(2.30, STATIONS[1], P / 2, "travelling", 2),
    Segment(3.50, STATIONS[1], P / 2, "sampling", 2),
    Segment(3.95, STATIONS[1], BC_YAW, "turning", 3),
    Segment(5.05, STATIONS[2], BC_YAW, "travelling", 3),
    Segment(6.25, STATIONS[2], BC_YAW, "sampling", 3),
    Segment(6.70, STATIONS[2], CA_YAW, "turning", 1),
    Segment(7.65, STATIONS[0], CA_YAW, "survey-complete", 1),
    Segment(8.00, STATIONS[0], 5 * P / 2, "turning", 1),
)


def smooth(t):
    return t * t * (3 - 2 * t)


def sample(kind, seconds):
    start, segments = (AVOID_START, AVOID) if kind == "avoid" else (ENV_START, ENV)
    point, yaw = start
    previous = 0.0
    seconds = max(0.0, min(DURATION, seconds))
    for segment in segments:
        if seconds <= segment.end:
            elapsed = seconds - previous
            u = smooth(elapsed / (segment.end - previous))
            x = point[0] + (segment.point[0] - point[0]) * u
            y = point[1] + (segment.point[1] - point[1]) * u
            return {
                "x": x, "y": y, "yaw": yaw + (segment.yaw - yaw) * u,
                "phase": segment.phase, "station": segment.station,
                "recorded": segment.phase == "sampling" and elapsed >= 0.85,
            }
        previous, point, yaw = segment.end, segment.point, segment.yaw
    raise AssertionError("The route must cover the complete film")


def forward(state):
    return math.sin(state["yaw"]), -math.cos(state["yaw"])


def range_cm(state):
    """Ray cast from the actual forward sensor face to the actual block AABB."""
    dx, dy = forward(state)
    origin = (state["x"] + dx * SENSOR_FACE, state["y"] + dy * SENSOR_FACE)
    x, y, width, depth, _ = OBSTACLE
    near, far = 0.0, 2.0
    for p, d, low, high in ((origin[0], dx, x - width / 2, x + width / 2),
                            (origin[1], dy, y - depth / 2, y + depth / 2)):
        if abs(d) < 1e-10:
            if p < low or p > high:
                return None
        else:
            a, b = sorted(((low - p) / d, (high - p) / d))
            near, far = max(near, a), min(far, b)
            if near > far:
                return None
    return round(near * 100) if 0 < near < 1.5 else None


def readout(kind, state):
    phase = state["phase"]
    if kind == "avoid":
        distance = range_cm(state)
        if phase == "approaching":
            return f"Simulated ultrasonic {distance} cm · approaching obstacle"
        if phase == "obstacle-detected":
            return f"Simulated ultrasonic {distance} cm · STOP · obstacle detected"
        labels = {
            "turning-left": "turn left · choosing a clear route",
            "turning-right": "turn right · aligning with clear route",
            "detouring": "detour · driving around obstacle",
            "passing-obstacle": "obstacle cleared · continue forward",
            "route-clear": "route clear · continue forward",
            "returning": "returning outside the blocked corridor",
        }
        return "Simulated avoidance · " + labels[phase]
    station = state["station"]
    if phase == "sampling":
        if state["recorded"]:
            return f"Simulated CSV {station:02}: {VALUES[station - 1]}"
        return f"Simulated station {station:02} · STOP · acquiring readings"
    if phase == "survey-complete":
        return "Simulated survey complete · 3 readings recorded in CSV"
    return f"Simulated survey · {'turning toward' if phase == 'turning' else 'travelling to'} station {station:02}"


def wheel_step(previous, current):
    """Differential drive: wheels stop during sensing and counterrotate on pivots."""
    dx, dy = current["x"] - previous["x"], current["y"] - previous["y"]
    fx, fy = forward(previous)
    distance = math.hypot(dx, dy) * (1 if dx * fx + dy * fy >= 0 else -1)
    turn = current["yaw"] - previous["yaw"]
    return ((distance + HALF_TRACK * turn) / WHEEL_RADIUS,
            (distance - HALF_TRACK * turn) / WHEEL_RADIUS)
