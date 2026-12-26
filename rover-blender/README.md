# Chronos rover source

This folder's own model is the first, invented rover. The website still loads it
for the rover story at the top of the Pre-University page. The curriculum's
pictures and the application films (`curriculum/`, `applications/`) show the
lab's own printed rover instead, whose file isn't in this public repo
(`curriculum/README.md`).

Authored assets are retained here so the website model can be edited and regenerated:

- `chronos_rover.blend`: editable Blender scene.
- `build_rover.py`: procedural bpy generator, verified with Blender 5.2.4 LTS.
- `chronos_rover.glb`: original approved export. The website uses a meshopt-compressed copy of it under `../src/assets/models/chronos/`, made with `npm run model:optimize`, with the same nodes, names, extras and vertex positions.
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

The verifier uses the freshly generated `build_report.json`. After approving an updated export, run `npm run model:optimize` from the repository root to update the website's copy, then run the website tests. The original generated scene is not itself a website dependency.

## Model limits

The rover is a mechanically proportioned design-review asset, not manufacturing CAD or an electrically validated design. Supplier CAD/drawings would improve motor/bracket patterns, shaft tolerances, actual board/connector envelopes, sensor mounting, tire/hub specification, and battery carrier/protection details. Validate clearances, electrical pinouts, BMS/fuse/charging arrangements, insulation, and current ratings before constructing hardware.
