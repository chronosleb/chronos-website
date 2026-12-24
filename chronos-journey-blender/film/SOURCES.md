# Sources and licenses

Everything the film uses from outside this repository is CC0 (public domain):
no attribution is required, and it is given here anyway. Nothing downloaded is
committed; `fetch_assets.py` fetches it into `.cache/film/` from `assets.json`.
Retrieved December 5, 2026.

## Poly Haven (https://polyhaven.com, CC0)

- **Studio light (HDRI):** `monochrome_studio_02`, for the bright exhibits
  (the services, and the model of the lab). The film itself uses nothing
  downloaded: its set, its light and its skies are made in code.

## From this repository

- The rover in the first Programs exhibit is the one students build, on the
  lab's printed chassis, built from code by `rover-blender/chassis/chassis_rover.py`
  (its wheels, ESP32 and ultrasonic sensor come from `chronos_rover.blend`).
- The glove in the third Programs exhibit (and on Projects and Sign
  Language) is Ishara, built from code by `glove-blender/build_ishara.py`
  on the right hand of the MakeHuman base mesh (CC0, see
  `chronos-journey-blender/human-story/third-party/`). Its display is drawn
  with Space Grotesk (the site's font) and Noto Sans Arabic (SIL Open Font
  License); the mark on its sensor pod is `src/assets/brand/chronos-mark-white.svg`.
- The Chronos sign on the workshop, and on the lab model's wall, is cut from
  `src/assets/brand/chronos-wordmark-white.svg`.

## Made here

Everything else is modelled in code in `kit/` and `shots/`, and drawn by
`make_terrain.py`, `make_board.py`, `make_print.py` and `screens/`:

- **The film's set:** one architect's model of the Lebanese coast (the
  mountain, the town, the port, the runway, the workshop and its line, the
  figures, the airliner, the ship, the containers and cranes), and the
  workbench it stands on. The place is invented: it isn't a map of anywhere.
- **The services:** the gearbox, the robot arm and its controller board, the
  printer and its part, the laptop and phone, the bottling line.
- **The lab model** on The space: the equipment the lab has, at 1:25.
- The expertise network, the monitor and the lead-screw stage.

The screens show invented applications and data, no real client's. The
aircraft, the ship and the machines are generic: they copy no real airline,
line or product.
