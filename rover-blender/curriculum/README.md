# Curriculum rover scenes

The ten pictures beside the Pre-University curriculum's sessions
(`/programs/pre-university/`) are short films of the lab's own rover, rendered
in Blender and played by scrolling. `render_scenes.py` opens the rover fresh for
each scene and changes it only in memory.

**The rover** is the one the lab prints: chassis, upper plate, sensor mount,
clips and top cover in their real shape, with the electronics they were made
for. Its file isn't in this public repo, since it holds the exact shapes of the
printed parts: publishing those is the owners' call. Both scripts read it from
`$CHRONOS_ROVER_BLEND` (ask the lab's owners for it). It has one empty per
assembly under `ROVER_ASSET`, with `assembly_component` set: `Chassis`,
`MotorMount_*` (the motors' screws and nuts), `Motor_*`, `Wheel_*`,
`BatteryPack`, `UpperPlate`, `Breadboard`, `Regulator`, `ESP32_Controller`,
`FourChannel_Driver` (an L298N, two channels), `SensorMount`,
`UltrasonicSensor`, `Clips`, `ClipPins`, `TopCover_*` and the `Wiring*` groups.
Its front is towards -Y and it stands on z = 0, in metres.

Render with Blender 5.1 or newer (Cycles, on an NVIDIA card), from the
repository root, then encode:

```bash
export CHRONOS_ROVER_BLEND=/path/to/our_rover.blend
blender --background --python-exit-code 1 --python rover-blender/curriculum/render_scenes.py -- --scale 75
node rover-blender/curriculum/encode.mjs --masters .cache/curriculum-rover/frames
```

Add `--session 6` for one scene, `--shots 4:23,6:3` for single frames
(session:frame), `--preview` for the last frame only, or `--validate` to
construct and check all scenes without rendering. The command above produces
240 frames of 1200 x 840 at 128 samples, which the encoder reduces to the
website's 800 x 560: about 20 minutes and 1.1 GB. Each frame gets its name only
once it is complete, so the same command continues an interrupted run. PNG
masters stay in the cache; only the WebP atlases and posters in
`src/assets/curriculum-rover/` ship. To change a picture, change the script,
render and encode again: never retouch the generated images by hand.

## The scenes

Every scene shares one studio: a dark floor that fades into the page's own
background (`#0b161d`), and soft lamps placed for a black rover: they draw
bright edges on it and stand to the sides, since a lamp straight behind would
mirror in the roof. Perspective cameras move slowly through each scene. All
hardware stays in focus, so small boards, fasteners and fabrication details
remain legible. The final frame is the poster.

| Session             | Scene                                                                                                                               |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 01 Programming      | The digital rover beside a matte programming study with four typed lines of C++; a restrained scan reveals the real rover.          |
| 02 CAD              | The chassis's engineering edges on a drawing grid, with its true width and length from the model, resolving into the solid part.    |
| 03 3D printing      | The rover's own chassis printed deck down, layer by layer, on a textured sheet, under a hotend on a V-slot gantry.                  |
| 04 Electronics      | Without the top cover: the upper plate comes down over the battery, then battery, controller, motor driver and wiring glow in turn. |
| 05 Drive            | Forward, reverse, a differential turn and a lower speed, shown by light on the floor.                                               |
| 06 Assembly         | The chassis comes down onto the motors; screws and wheels follow along guide lines.                                                 |
| 07 Sensors          | The fitted ultrasonic sensor, its connection, and sound waves leaving it.                                                           |
| 08 Application I    | The rover reads the distance to a box, crosses no further than a stop line, and stops.                                              |
| 09 Mobile interface | A concept phone interface sends a command to the rover and shows its state.                                                         |
| 10 Showcase         | A close three-quarter studio portrait of the complete rover, without a glowing plinth or decorative objects.                        |

Everything added around the rover (studio, printer, phone, sound waves,
obstacle) is an illustration, and the captions in
`src/data/curriculum-journey.js` say so. The rover carries an ultrasonic
sensor only: no line sensors or environmental sensor are drawn on it. The top
cover is a checked design, not a photographed part. On-screen text uses
Cascadia Mono (SIL Open Font License) when it is installed, and DejaVu Sans
Mono otherwise.

## On the page

`encode.mjs` reduces the frames to 800 × 560, fades their edges, flattens them
onto `#0b161d` with no added bloom, then packs each scene into a 4 × 6 WebP atlas and a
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
