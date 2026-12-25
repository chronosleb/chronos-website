# Curriculum rover scenes

The ten pictures beside the Pre-University curriculum's sessions
(`/programs/pre-university/`) are short films of the real Chronos rover,
rendered in Blender and played by scrolling. `render_scenes.py` opens
`../chronos_rover.blend` fresh for each scene and changes it only in memory:
the rover's `.blend`, its GLB and the website model are never written. It
asserts the 19 original assembly roots first. All offsets are relative to the
authored positions, in metres.

Render with Blender 5.2 (EEVEE), from the repository root, then encode:

```powershell
& 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe' --background --python-exit-code 1 --python rover-blender/curriculum/render_scenes.py -- --scale 75 --samples 48 --out .cache/curriculum-redo/frames
node rover-blender/curriculum/encode.mjs --masters .cache/curriculum-redo/frames
```

Add `--session 6` for one scene, `--frame 23` for one frame, `--preview` for
the last frame only, or `--validate` to construct and check all scenes without
rendering. The command above produces 240 frames of 1200 × 840 at 48 samples,
supersampled before the website's 800 × 560 output. The defaults are 1600 × 1120
at 64 samples. Output paths are resolved against the repository before Blender
opens a file, since opening a Blender file can change its working directory.
PNG masters stay in the cache;
only the WebP atlases and posters in `src/assets/curriculum-rover/` ship. To
change a picture, change the script, render and encode again: never retouch
the generated images by hand.

## The scenes

Every scene shares one studio: a dark floor that fades into the page's own
background (`#0b161d`), soft key and overhead light, and restrained blue and
coral rim lights. Perspective cameras move slowly through each scene. All
hardware stays in focus, so small boards, fasteners and fabrication details
remain legible. Screen-space ray tracing and depth-of-field blur are disabled
to avoid transparent-floor edge artefacts. The final frame is the poster.

| Session             | Scene                                                                                                                            |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| 01 Programming      | The digital rover beside a matte programming study with four typed lines of C++; a restrained scan reveals the real rover.       |
| 02 CAD              | The chassis's engineering edges on a drawing grid, with its true width and length from the model, resolving into the solid part. |
| 03 3D printing      | A chassis-shaped part printed deck down, layer by layer, on a textured sheet, under a hotend on a V-slot gantry.                 |
| 04 Electronics      | Battery, controller, motor driver and wiring glow in turn while the focus follows them.                                          |
| 05 Drive            | Forward, reverse, a differential turn and a lower speed, shown by light on the floor.                                            |
| 06 Assembly         | Brackets, motors and wheels move onto their mounts along guide lines.                                                            |
| 07 Sensors          | The fitted ultrasonic sensor, its connection, and sound waves leaving it.                                                        |
| 08 Application I    | The rover reads the distance to a box, crosses no further than a stop line, and stops.                                           |
| 09 Mobile interface | A concept phone interface sends a command to the rover and shows its state.                                                      |
| 10 Showcase         | A close three-quarter studio portrait of the complete rover, without a glowing plinth or decorative objects.                     |

Everything added around the rover (studio, printer, phone, sound waves,
obstacle) is an illustration, and the captions in
`src/data/curriculum-journey.js` say so. The rover carries an ultrasonic
sensor only: no IR array or environmental sensor is drawn on it, and the
printed part is not the rover's aluminium chassis. On-screen text uses
Cascadia Mono (SIL Open Font License) when it is installed.

## On the page

`encode.mjs` reduces the frames to 800 × 560, flattens them onto `#0b161d`
with no added bloom, then packs each scene into a 4 × 6 WebP atlas and a
poster (its last frame). Each poster is exactly 800 × 560 and each atlas
3200 × 3360: these must match the browser player's frame geometry. A previous
640 × 448 set was incompatible and caused incorrect crops. The asset unit
test guards this contract.

The renderer records the scene, complete frame list, dimensions, and source
hashes in each cached `manifest.json`. The encoder validates all ten scenes
before encoding, prepares the complete set in `.cache/curriculum-redo/encoded/`,
and replaces production assets only after every stage is ready. It refuses
incomplete, mixed-revision or undersized inputs.

The page draws one frame at a time from the atlas
into a 2D canvas as the reader scrolls (`src/scripts/curriculum-rover-films.js`):
no WebGL, no render loop and no dependency. At most two decoded atlases are
kept. Without JavaScript, with reduced motion or with Save-Data, the posters
alone are shown and no atlas is downloaded.
