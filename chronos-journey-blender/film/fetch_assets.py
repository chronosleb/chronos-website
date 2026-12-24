#!/usr/bin/env python3
"""Download the CC0 studio light the bright exhibits use.

    python3 chronos-journey-blender/film/fetch_assets.py

Reads assets.json (beside this file) and downloads into .cache/film/assets
(or $CHRONOS_FILM_ASSETS) from Poly Haven (https://polyhaven.com). Files that
are already there are skipped, so it is safe to run again. Nothing downloaded
is committed: only the rendered frames. The film's own shots need none of it.
"""

import json
import os
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
ASSETS = os.environ.get("CHRONOS_FILM_ASSETS", os.path.join(REPO, ".cache", "film", "assets"))
API = "https://api.polyhaven.com"
AGENT = {"User-Agent": "asset-fetch-script/1.0"}


def fetch(url, tries=4):
    """The contents of url; retries on a stalled or failed connection."""
    for attempt in range(tries):
        try:
            request = urllib.request.Request(url, headers=AGENT)
            with urllib.request.urlopen(request, timeout=60) as r:
                return r.read()
        except OSError:
            if attempt == tries - 1:
                raise
            time.sleep(2 * (attempt + 1))


def main():
    with open(os.path.join(HERE, "assets.json")) as f:
        manifest = json.load(f)
    for asset, res in manifest["hdris"].items():
        folder = os.path.join(ASSETS, "polyhaven", "hdris", asset)
        if os.path.isdir(folder) and any(n.endswith((".hdr", ".exr")) for n in os.listdir(folder)):
            print(f"{asset}: already here")
            continue
        file = json.loads(fetch(f"{API}/files/{asset}"))["hdri"][res]["hdr"]
        os.makedirs(folder, exist_ok=True)
        path = os.path.join(folder, f"{asset}_{res}.hdr")
        with open(path + ".part", "wb") as f:
            f.write(fetch(file["url"]))
        os.replace(path + ".part", path)
        print(f"{asset}: {file['size'] / 1e6:.1f} MB")
    print("Assets are in", ASSETS)


if __name__ == "__main__":
    main()
