# Chronos rover source

The website shows the lab's own printed rover: in the rover story at the top of
the Pre-University page (`story/`), in the curriculum's pictures (`curriculum/`)
and in the application films (`applications/`). Its file isn't in this public
repo (`curriculum/README.md`); only rendered pictures of it are.

## The rover story (`story/`)

`render_story.py` renders the 88 pictures that scrolling plays, from a drawing
to the built rover, and the 36 that turn it round, 1280 x 1024 on a transparent
ground (`$CHRONOS_ROVER_BLEND` names the rover's file). It writes where the
rover and its labelled parts are in each to `story.json`. It uses the helpers of
`curriculum/render_scenes.py`, continues where it stopped, and starts over when
either script changes.

```bash
blender --background --python-exit-code 1 --python rover-blender/story/render_story.py
node rover-blender/story/encode.mjs --masters .cache/rover-story/frames
node scripts/make-motion.mjs rover-story rover-turn
```

`encode.mjs` writes `src/assets/rover-story/` (the pictures and `places.json`),
`make-motion.mjs` the motion between the pictures (`src/assets/motion/`).
`npm run test:budgets` keeps the pictures under 4.5 MB together.

## The earlier rover

This folder's own model is the first, invented rover. No page shows it any
more, but the rover of the first exhibit takes its wheels and two boards from
it (`chassis/`):

- `chronos_rover.blend`: editable Blender scene.
- `build_rover.py`: procedural bpy generator, verified with Blender 5.2.4 LTS.
- `verify_rover.py`: structural/export validation after regeneration.

Generated previews, reports, logs, and `.blend1` backups are not retained in the repository. The generator recreates its outputs; `.gitignore` excludes them.

## Open and inspect

In Blender, choose File > Open and select `chronos_rover.blend`. Numpad 0 shows the active camera. Expand CHRONOS ROVER in the Outliner to inspect Chassis, Wheels, Motors, Electronics, Sensors, Wiring, and Fasteners. The Studio collection contains cameras, lights, and ground and is excluded from GLB export.

There are 399 mesh objects beneath 19 assembly parents. Each parent has an authored mount/axle origin and unit scale. The evaluated asset has 151,882 triangles and no image textures. Coordinates are meters, Blender Z-up; export converts to glTF Y-up. Major parts remain independently selectable.

## Regenerate

Run from this repository's root in PowerShell, adjusting the installed Blender path if needed:

```powershell
& 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe' --background --factory-startup --python-exit-code 1 --python '.\rover-blender\build_rover.py'
```

Append `-- --skip-render` to generate without previews, or `-- --resolution 1920` for larger previews. Regeneration overwrites the generated Blender file, GLB, and report; save manual edits under a separate filename first.

After generation:

```powershell
& 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe' --background '.\rover-blender\chronos_rover.blend' --python-exit-code 1 --python '.\rover-blender\verify_rover.py'
```

The verifier uses the freshly generated `build_report.json` and `chronos_rover.glb`, which `.gitignore` leaves out.

## Model limits

The rover is a mechanically proportioned design-review asset, not manufacturing CAD or an electrically validated design. Supplier CAD/drawings would improve motor/bracket patterns, shaft tolerances, actual board/connector envelopes, sensor mounting, tire/hub specification, and battery carrier/protection details. Validate clearances, electrical pinouts, BMS/fuse/charging arrangements, insulation, and current ratings before constructing hardware.
