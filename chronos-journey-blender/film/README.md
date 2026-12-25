# The homepage film

The homepage journey is a film: five scenes, rendered ahead of time in Blender
with Cycles (path tracing) and played back by scrolling. A visitor's device
only draws pictures, so the film looks the same on any phone or laptop and
needs no 3D engine. This folder builds it.

The film is one thing, seen five times: an architect's scale model of the
Lebanese coast, 2.6 m wide at 1:300, on a workbench in the lab. The mountain
is plywood cut layer by layer, the sea is tinted resin, the buildings are card
and basswood, the people are printed figures 6 mm tall. In every shot
something in the model moves, not only the camera. One figure is red, all the
way through.

| Chapter        | Scene (`shots/`) | What happens                                                            |
| -------------- | ---------------- | ----------------------------------------------------------------------- |
| 01 Departure   | `departure.py`   | Dusk: a plane takes off past the red figure, and the town's windows dim |
| 02 Consumption | `consumption.py` | Night at the port: containers come down until their wall hides the town |
| 03 Commitment  | `commitment.py`  | An empty plot: the workshop goes up around the red figure, lights on    |
| 04 Production  | `production.py`  | Morning inside it: robots, a line of red gears, printers. It loops      |
| 05 Society     | `society.py`     | Evening: the town lights up, red containers leave, and it's a model     |

The same folder renders the exhibits: one subject each, alone, on a
transparent ground so it sits on the page.

| Where                              | Scene (`shots/`)       | What it shows                                                        |
| ---------------------------------- | ---------------------- | -------------------------------------------------------------------- |
| Services, software development     | `exhibit_software.py`  | Code wiping into the orders app it makes, on a laptop and a phone    |
| Services, mechanical design        | `exhibit_mechanism.py` | A planetary gearbox coming together, with gears that really mesh     |
| Services, electronics and robotics | `exhibit_robot.py`     | A small robot arm placing the processor on a routed board            |
| Services, 3D printing              | `exhibit_print.py`     | A printer building a herringbone gear, infill and all                |
| Services, custom engineering       | `exhibit_line.py`      | A bottling line whose press caps the bottles                         |
| Services, products; E-Shara        | `exhibit_glove.py`     | E-Shara, the sign language glove (`glove-blender/`), fingers closing |
| The space                          | `exhibit_lab.py`       | What the lab has, as a cutaway model                                 |
| Pre-University                     | `exhibit_rover.py`     | The rover students build (`rover-blender/chassis/`), rolling         |

Each scene is a Python file that builds everything from code: there is no
`.blend` to keep in sync. `kit/` holds what they share: meshes, materials,
lights and the camera (`core.py`), the scale model's materials, buildings,
trees and figures (`model.py`), its workshop (`hall.py`), its runway, port and
roads and the bench it stands on (`places.py`), the bright studio and machined
parts of the service exhibits (`bench.py`), and props such as the airliner and
the containers (`props.py`).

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

You need Blender 5.1 or newer with a GPU that Cycles supports. The film needs
nothing from outside this repository; the bright exhibits use one CC0 studio
light (see [SOURCES.md](SOURCES.md)), and the rover needs the lab's chassis
print file (see [its README](../../rover-blender/chassis/README.md)).

1. Cut the model's layers and make the exhibits' pictures (a minute in all),
   into `.cache/film/made/`:

   ```bash
   python3 chronos-journey-blender/film/make_terrain.py
   python3 chronos-journey-blender/film/make_board.py
   python3 chronos-journey-blender/film/make_print.py
   node chronos-journey-blender/film/make_screens.mjs
   ```

2. Fetch the studio light into `.cache/film/`:

   ```bash
   python3 chronos-journey-blender/film/fetch_assets.py
   ```

3. Compose. A preview frame takes a few seconds:

   ```bash
   blender -b --factory-startup --python chronos-journey-blender/film/render.py -- --shot departure --preview --frames 0,14,29
   ```

   Add `--aspect tall` for the phone cut, `--aspect exhibit` for an exhibit
   scene, and `--blend` to save the built scene as a `.blend` you can open and
   look around in.

4. Render everything, film and exhibits (about an hour on an
   RTX 5050; it resumes where it stopped). Keep the computer awake: a laptop
   that sleeps pauses the render.

   ```bash
   BLENDER=blender sh chronos-journey-blender/film/render_all.sh
   ```

5. Encode what the site ships, then check the page (`npm run dev`):

   ```bash
   node scripts/encode-film.mjs
   node scripts/make-motion.mjs   # the motion between the pictures (needs python3 with OpenCV)
   ```

## Changing a scene

- A scene's `build()` makes it once; `frame(state, t, aspect)` places
  everything that moves for a moment `t` from 0 to 1, so a frame is the same
  every time it is rendered. A film shot also lists what moves
  (`state["motion"]`), and `render.py` samples it into keyframes so the
  shutter blurs it.
- `production.py` must end where it starts: the landing plays it on a loop.
- The screens in the software exhibit and the bottles' label are pages in
  `screens/`; edit them and run `make_screens.mjs`.
- `FRAMES` is how many frames the scene has. The first and last chapters have
  half a chapter of scrolling each, so they have fewer.
- On a wide screen the text sits at the bottom left of the picture: keep that
  area quiet and dark, and the subject to its right. On a phone the words are
  under the picture, so a tall frame can be filled. `FOCUS` in `journey-film.js` and `object-position` in
  `journey.css` crop around the same points.
- After rendering, run the encoder and commit `src/assets/journey/`.

## Limits

The model is a model: the coast is made up, with a headland, a port and a
runway on the water where Beirut has them, not a survey. The aircraft, the
machines and the lab's cutaway are generic. The story and its enterprises are
a vision; the page says so.
