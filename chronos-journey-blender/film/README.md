# The homepage film

The homepage journey is a film: five scenes, rendered ahead of time in Blender
with Cycles (path tracing) and played back by scrolling. A visitor's device
only draws pictures, so the film looks the same on any phone or laptop and
needs no 3D engine. This folder builds it.

| Chapter        | Scene (`shots/`) | What it shows                                                      |
| -------------- | ---------------- | ------------------------------------------------------------------ |
| 01 Departure   | `departure.py`   | An airport gate at dusk: the graduate, a red suitcase, an airliner |
| 02 Consumption | `consumption.py` | A container port at night, after rain                              |
| 03 Commitment  | `commitment.py`  | A small workshop, late: two people and the rover prototype         |
| 04 Production  | `production.py`  | A factory floor in morning sun: a line of rovers                   |
| 05 Society     | `society.py`     | A rooftop at sunset over a town of workshops                       |

The same folder renders the exhibits: one subject each, alone in a dark
studio, on a transparent ground so it sits on the page.

| Where                           | Scene (`shots/`)       | What it shows                                                        |
| ------------------------------- | ---------------------- | -------------------------------------------------------------------- |
| Programs, 01                    | `exhibit_rover.py`     | The rover students build (`rover-blender/chassis/`), rolling         |
| Programs, 02                    | `exhibit_network.py`   | Fields of expertise as lit glass nodes joined by rods                |
| Programs, 03; Projects; E-Shara | `exhibit_glove.py`     | E-Shara, the sign language glove (`glove-blender/`), fingers closing |
| Programs, 04                    | `exhibit_workspace.py` | A monitor and a lead-screw stage whose carriage travels              |
| The space                       | `exhibit_circuit.py`   | A controller board on standoffs, the camera circling it              |

Each scene is a Python file that builds everything from code: there is no
`.blend` to keep in sync. `kit/` holds what they share: meshes, materials,
lights and the camera (`core.py`), people (`humans.py`) and props such as the
airliner, the containers and the machines (`props.py`).

## How it reaches the site

```text
shots/*.py  --render.py-->  .cache/film/frames/<shot>/<aspect>/NNN.png   (masters, not committed)
            --scripts/encode-film.mjs-->  src/assets/journey/             (committed, what ships)
                wide/ and tall/   one AVIF per frame
                stills/           one WebP per chapter
```

The exhibits go the same way, into `src/assets/exhibits/` (frames with
transparency, a still each, and `network.json`: where the network's nodes are
in every frame, for the page's text labels). `src/scripts/exhibit-film.js`
plays them.

`src/scripts/journey-film.js` plays the journey's frames; `src/components/journey/Journey.astro`
puts a still in each chapter, so the story reads without JavaScript and with
reduced motion. There are two cuts of every scene: `wide` (1600×900) for
landscape screens and `tall` (720×1280), composed separately, for a phone held
upright.

## Rebuild

You need Blender 5.1 or newer with a GPU that Cycles supports, and about
700 MB of disk for the downloaded assets.

1. Fetch the assets (CC0, see [SOURCES.md](SOURCES.md)) into `.cache/film/`:

   ```bash
   python3 chronos-journey-blender/film/fetch_assets.py
   ```

2. Install the MPFB add-on (people) into the film's own Blender profile, so
   your own Blender setup is left alone:

   ```bash
   BLENDER_USER_RESOURCES=$PWD/.cache/film/blender-user blender --online-mode --command extension install mpfb --enable
   ```

   Then run step 1 again: it unpacks the clothes, hair and skins into that
   profile.

3. Compose. A preview frame takes a few seconds:

   ```bash
   BLENDER_USER_RESOURCES=$PWD/.cache/film/blender-user blender -b --python chronos-journey-blender/film/render.py -- --shot departure --preview --frames 0,23
   ```

   Add `--aspect tall` for the phone cut, `--aspect exhibit` for an exhibit
   scene, and `--blend` to save the built scene as a `.blend` you can open and
   look around in.

4. Render everything, film and exhibits (about an hour and a half on an
   RTX 5050; it resumes where it stopped). Keep the computer awake: a laptop
   that sleeps pauses the render.

   ```bash
   BLENDER=blender sh chronos-journey-blender/film/render_all.sh
   ```

5. Encode what the site ships, then check the page (`npm run dev`):

   ```bash
   node scripts/encode-film.mjs
   ```

## Changing a scene

- The monitor in exhibit 04 shows `screens/workspace.png`, a screenshot of
  `screens/workspace.html` at 1920×1200. Edit the HTML, take the screenshot
  again with any browser, and render.

- A scene's `build()` makes it once; `frame(state, t, aspect)` places the
  camera for a moment `t` from 0 to 1. Nothing is keyframed, so a frame is
  the same every time it is rendered.
- `FRAMES` is how many frames the scene has. The first and last chapters have
  half a chapter of scrolling each, so they have fewer.
- The text sits on the left of a wide frame and at the bottom of a tall one.
  Keep those areas quiet and dark, and the subject on the right (wide) or in
  the upper half (tall). `FOCUS` in `journey-film.js` and `object-position` in
  `journey.css` crop around the same points.
- People are framed from behind, in silhouette or out of focus. MakeHuman
  bodies, clothes and posture read as real; faces close up do not.
- After rendering, run the encoder and commit `src/assets/journey/`.

## Limits

The scenes are built from code and CC0 scans, not photographed. The town in
chapter 5 is simple blocks that rely on evening light, and the aircraft and
machines are generic, not real models. The story and its enterprises are a
vision; the page says so.
