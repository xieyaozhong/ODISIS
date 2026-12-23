"""Turns the original event paintings (PNG) into the files the game shows.

    python3 scripts/build-art.py <folder with the original PNGs>

The originals are very dark, and most of their engraved bronze lines sit in the
shadows. A gentle tone curve lifts those shadows; colours stay as painted. The
page and the cutscenes both draw the result as it is, with no filter on top.
The originals live in the git history: `git show c3cadef^:public/images/events/departure.png`.
Needs: pip install opencv-python-headless pillow
"""
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / "public" / "images" / "events"
# The sunset over Pylos is already bright.
GAMMA = {"pylos-oar": 0.94}
BLACK = 2


def curve(gamma: float) -> np.ndarray:
    x = np.clip((np.arange(256) - BLACK) / (255 - BLACK), 0, 1)
    return np.clip(np.round((x**gamma) * 255), 0, 255).astype(np.uint8)


for source in sorted(Path(sys.argv[1]).glob("*.png")):
    image = cv2.LUT(cv2.imread(str(source)), curve(GAMMA.get(source.stem, 0.8)))
    painting = Image.fromarray(cv2.cvtColor(image, cv2.COLOR_BGR2RGB))
    small = painting.resize((960, round(960 * painting.height / painting.width)), Image.LANCZOS)
    large_quality = 84
    while True:
        painting.save(OUT / f"{source.stem}.webp", quality=large_quality, method=6)
        if (OUT / f"{source.stem}.webp").stat().st_size < 380_000:
            break
        large_quality -= 4
    small.save(OUT / f"{source.stem}-960.webp", quality=76, method=6)
    print(source.stem, painting.size, large_quality, *(f"{(OUT / f).stat().st_size // 1024} KB" for f in (f"{source.stem}.webp", f"{source.stem}-960.webp")))
