# The rover students build

`chassis_rover.py` builds, from code, the rover of the Pre-University Program on
the lab's own printed chassis. The first Programs exhibit
(`chronos-journey-blender/film/shots/exhibit_rover.py`, through
`props.chassis_rover()`) renders it.

- **The chassis** is the lab's print file, `chassis_rover_final.3mf` (black PLA;
  the walls of its first two layers are red). It is used the way it mounts:
  flipped, so the motor brackets hang down and the face printed on the bed is the
  deck, with a red outline round every edge. The print file is not in this
  public repo: the builder reads it from `$CHRONOS_CHASSIS_3MF`, by default
  `~/chronos/prints/rover/parts/chassis/v1/chassis_rover_final.3mf`.
- **On it**, the parts its holes and cutouts were designed for: four TT gear
  motors in the brackets, an L298N on the four-hole square, an SG90 servo in the
  front cutout panning an HC-SR04, a printed 3x18650 battery box on the rear
  deck with an ESP32 on its lid, and the leads between them (the motor leads
  come up through the slots beside the driver).
- **From the earlier model** (`../chronos_rover.blend`): the wheels, the ESP32
  board and the HC-SR04. The wordmark on the battery box is
  `src/assets/brand/chronos-wordmark-white.svg`.

Render it on CUDA, not OptiX: its bevel shaders make OptiX compile a kernel at
render time, which needs more than 3 GB of memory. `exhibit_rover.py` switches to
CUDA itself.

```bash
blender -b --factory-startup --python chronos-journey-blender/film/render.py -- --shot exhibit_rover --aspect exhibit
node scripts/encode-film.mjs
node scripts/make-motion.mjs   # the motion between the pictures (needs python3 with OpenCV)
```
