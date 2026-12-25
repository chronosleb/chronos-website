# E-Shara, the sign language glove

The model of E-Shara (called Ishara until 2026-12-24; the code's names keep
it) that both sites show: the exhibit on Programs 03, Projects and E-Shara
(`chronos-journey-blender/film/shots/exhibit_glove.py`), and the hand whose
fingers fold on E-Shara's own site (`render_fingers.py`).

It follows the working prototype in Rami's photos, part for part, drawn
as a finished product (Rami, 2026-12-17: "neat, not cheap like a prototype,
no ugly wires … like a real product"):

| On the prototype                                 | On the model                                                                                                          |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| A black knitted glove                            | A seamless black technical knit, with a rib-knit cuff and fine creases over the finger joints                         |
| A flex sensor taped along each finger            | A sensor channel sealed along the back of each finger: satin black TPU over the copper ladder                         |
| Force-sensitive resistors on the fingertips      | A thin silicone pad on each fingertip                                                                                 |
| The motion sensor (IMU) on the back of the hand  | A small aluminium pod, the Chronos mark printed on it                                                                 |
| ESP32, MCP3008, MEMS microphone and OLED display | One wrist unit: dark anodised aluminium, a display under cover glass, two microphone holes, a USB-C port and a button |
| Jumper wires                                     | None: the leads run inside the fabric                                                                                 |
| —                                                | A soft-touch wrist band, and a pull loop of red webbing (#b12129) at the cuff                                         |

The display shows a sign just translated: مرحبا, "Hello".

## Files

- `build_ishara.py` builds the glove in Blender: the shell, the rig, the
  sensors and the wrist unit, all from code. Import it and call `build()`,
  then `pose(rig, closure)` (0 an open hand, 1 a loose grip, or a number for
  each finger); the exhibit film does. Run on its own with `-- --blend` it saves `ishara_glove.blend` (not
  committed) to open and look round.
- `make_display.py` draws `textures/ishara-display.png` (the display) and
  `textures/chronos-mark.png` (the printed mark, from
  `src/assets/brand/chronos-mark-white.svg`). Run it with `python3 -I`; it
  needs Pillow with libraqm and the Noto Sans Arabic font.
- `render_fingers.py` renders the hand for E-Shara's site, in layers: the hand
  without its fingers, and each finger on its own through its fold. Laid over
  each other they give the hand in any pose. Whole hands (a fist among them)
  are rendered too, to check that. Into `.cache/film/frames/fingers/`, with
  the palm and the wrist unit.
- `render_previews.py` renders the stills in `previews/`, in the exhibit
  film's studio: a three-quarter view, the wrist unit close, and two 16:10
  pictures of the whole glove, its back (`card.png`) and its palm with the
  fingertip pads (`palm.png`), for a project's page. A JSON file next to
  each says where the parts are in the picture, for labels. They aren't
  committed.

## How it is made

- **The hand** is the right hand of the MakeHuman base mesh (CC0,
  `chronos-journey-blender/human-story/third-party/`), cut 7 cm up the
  forearm. Its fine detail (nails, skin creases) is smoothed away as a glove
  does, and it is made 1.3 mm larger all round, then subdivided.
- **The rig** comes from the mesh's own joint markers (`joint-r-finger-*`):
  forearm, hand and three bones a finger, weighted with Blender's automatic
  (bone heat) weights. The rest pose raises the hand a little at the wrist and
  draws the fingers together.
- **The parts are laid on the glove** by ray casting from the bones out to the
  surface: each sensor channel follows the back of its finger, each pad the
  curve of its fingertip. They take the glove's weights, so they bend with the
  fingers. The wrist band is the glove's own surface between two cuts,
  thickened; the pods are rounded superellipses wrapped round the wrist or
  the hand.
- **Materials** are procedural (Cycles): the knit's grain, ribs and creases,
  the sensor's ladder and the pads' rings come from shader nodes, the display
  and the mark from the two textures.

Units are metres. In the model's frame the wrist joint is at the origin, +Y
runs from the elbow to the fingers, +Z out of the back of the hand, and the
thumb is on −X (a right hand).

## Render

Blender 5.1 or newer, with a GPU that Cycles supports.

```bash
blender -b --factory-startup --python glove-blender/render_previews.py
blender -b --factory-startup --python chronos-journey-blender/film/render.py -- --shot exhibit_glove --aspect exhibit
node scripts/encode-film.mjs
node scripts/make-motion.mjs   # the motion between the pictures (needs python3 with OpenCV)
```

For E-Shara's site (`eshara/`): the hand's 81 frames (about 80 seconds), then its pictures, the
press pictures and where the parts are (`eshara/src/data/hand.json`):

```bash
blender -b --factory-startup --python glove-blender/render_fingers.py
blender -b --factory-startup --python glove-blender/render_fingers.py -- --only open,wrist --lit
node scripts/encode-hand.mjs
```

In the first block, the second command renders the exhibit's 32 frames into `.cache/film/frames/`; the
encoder turns them into the site's AVIF frames and its still
(`src/assets/exhibits/glove/`, `src/assets/exhibits/stills/glove.webp`),
skipping any exhibit that wasn't rendered.

## Earlier model

Until December 2026 the site showed an earlier concept glove
(`build_glove.py`, `chronos_sign_glove.blend` and `.glb`, a three.js viewer
and its checks). It is in the repository's history.
