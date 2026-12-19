# Application-track rover films

Three editable Blender scenes replace the flat canvas application drawings:
line following, obstacle avoidance and environmental monitoring. They use the
original `../chronos_rover.blend`, its actual wheels, motors, electronics and
wiring. The source Blender project, raw GLB, website GLB, main live rover and
ten curriculum films are not overwritten.

The generator adds a physical test mat, black tape, rounded cast obstacles,
an illustrative IR array and an environmental sensor module with mounting
posts, ventilated housing, gas-sensor mesh, light-sensor package and loom.
Materials use the Chronos palette, bevels, procedural surface roughness and
soft studio lighting. Routes and readings are illustrative, not validated
hardware behaviour. They are not new curriculum facts or hardware claims.

## Reproduce (Blender 5.2.4 LTS)

From the repository root in PowerShell:

```powershell
$blender = 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
& $blender --background --python-exit-code 1 --python rover-blender/applications/render_scenes.py -- --preview
& $blender --background --python-exit-code 1 --python rover-blender/applications/render_scenes.py
& $blender --background --python-exit-code 1 --python rover-blender/applications/verify.py
& $blender --background --python-exit-code 1 --python rover-blender/applications/encode.py
node rover-blender/applications/publish.mjs
```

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

The 24-sample EEVEE render uses the existing curriculum studio helpers.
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

To update only obstacle avoidance and environmental monitoring while preserving
the existing line-following film and poster byte-for-byte:

```powershell
& $blender --background --python-exit-code 1 --python rover-blender/applications/render_scenes.py -- --track avoid --out .cache/application-behavior/masters
& $blender --background --python-exit-code 1 --python rover-blender/applications/render_scenes.py -- --track env --out .cache/application-behavior/masters
& $blender --background --python-exit-code 1 --python rover-blender/applications/encode.py -- --masters .cache/application-behavior/masters --tracks avoid env
node rover-blender/applications/publish.mjs .cache/application-behavior/masters avoid env
```

Selective publishing checks every selected film before writing any, and retains
unselected films, posters and their readout data. The revised editable projects
are in `.cache/application-behavior/masters/{avoid,env}/`.

Wait for the encoder to exit successfully before publishing. The MP4 check
rejects unfinished files (missing/truncated `moov` or `mdat` atoms). The local
static server supports video byte ranges so paused phase inspection and seeking
work like production; the focused browser test covers this and timed readouts.
