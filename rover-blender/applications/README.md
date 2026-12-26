# Application-track rover films

Three editable Blender scenes show the applications: line following, obstacle
avoidance and environmental monitoring. They use the lab's own rover, read from
`$CHRONOS_ROVER_BLEND` like the curriculum's scenes
(`../curriculum/README.md` says what it is and why it isn't in this repo).

The generator adds a physical test mat, black tape, rounded cast obstacles, and
two illustrative configurations: four line sensors on a simplified holder in
the empty servo opening (the line follower has no servo and no ultrasonic
sensor), and an environmental sensor board on the roof of the top cover, with a
ventilated housing, gas-sensor mesh, light-sensor package and loom. Routes and
readings are illustrative, not validated hardware behaviour. They are not new
curriculum facts or hardware claims.

## Reproduce

Blender 5.1 or newer (Cycles, on an NVIDIA card), from the repository root:

```bash
export CHRONOS_ROVER_BLEND=/path/to/our_rover.blend
R=rover-blender/applications
blender --background --python-exit-code 1 --python $R/render_scenes.py -- --shots 1,34
blender --background --python-exit-code 1 --python $R/render_scenes.py
blender --background --python-exit-code 1 --python $R/verify.py
blender --background --python-exit-code 1 --python $R/encode.py
node $R/publish.mjs
```

The second command renders all 352 frames in about 25 minutes; run it again to
continue after a stop.

Use the repository's pinned Node version. No extra packages, external models,
textures or standalone ffmpeg installation are required. `encode.py` uses
Blender's native H.264 encoder, with Standard colour management for the
already AgX-transformed PNG masters (avoids a second display transform).

All films are 800 × 560, silent and looped at 16 fps. Line following remains
96 frames / six seconds. The other two are 128 frames / eight seconds:

- Obstacle avoidance approaches a block, stops at an 8 cm illustrated range,
  pivots left with counterrotating wheels, passes around the block, then
  returns through a clear corridor.
- Environmental monitoring visits three marked stations, stops for acquisition,
  blinks the sensor-board LED and records each simulated CSV row after sampling.

`motion.py` defines the application-specific sequences and differential wheel
movement without Blender dependencies. Test it before rendering:

```powershell
python -m unittest discover -s rover-blender/applications -p test_motion.py
```

The tests check stops, pivoting, collision clearance along the complete route,
three stationary measurements before CSV logging, and closed routes. The Blender
verifier also checks that actual keyed positions and wheel rotations match the
motion records. `--validate` prepares a project for these checks without rendering.

The render uses the curriculum's studio helpers, at 1200 x 840; the films are
reduced to 800 x 560. Colours are plain ("Standard"), since AgX turns a white
mat grey.

`--track line|avoid|env` renders one application; `--out` changes the local
masters directory. Final output defaults to `.cache/application-rover/masters/`.
That directory contains each editable `.blend`, PNG masters and a provenance
manifest with source/model fingerprints and timed simulated readouts.

Open `line/line.blend`, `avoid/avoid.blend` or `env/env.blend` in that directory
to inspect the new geometry and keyed routes. Use the timeline or camera view
(Numpad 0); components remain separate. For reproducible changes, edit the
generator and render again rather than modifying encoded movies.

`publish.mjs` validates selected sequences, dimensions, source fingerprints,
readout counts, finalized MP4 containers and a 2 MB/movie limit before publishing to
`src/assets/application-rover/`. Only compact MP4s, WebP posters and timed
readout JSON ship. Native video playback is loaded on visibility, paused
offscreen/in background tabs, and starts with posters only for reduced motion.
The existing shared Play/Pause button is retained. Without JavaScript, each
poster and all application text remain visible.

To update one film and keep the others byte for byte, name it in each step:

```bash
blender --background --python-exit-code 1 --python $R/render_scenes.py -- --track avoid
blender --background --python-exit-code 1 --python $R/encode.py -- --tracks avoid
node $R/publish.mjs .cache/application-rover/masters avoid
```

Selective publishing checks every selected film before writing any, and retains
unselected films, posters and their readout data.

Wait for the encoder to exit successfully before publishing. The MP4 check
rejects unfinished files (missing/truncated `moov` or `mdat` atoms). The local
static server supports video byte ranges so paused phase inspection and seeking
work like production; the focused browser test covers this and timed readouts.
