"""Create a standalone alternative public/assets directory in a new location.

The local edition and the candidate edition intentionally have different
opening stills, sample prints and cabin finishes. No input images required.
"""
from pathlib import Path
import json
import math
import random
import sys

import numpy as np
from PIL import Image, ImageDraw

destination = Path(sys.argv[1])
destination.mkdir(parents=True, exist_ok=False)
room = destination / "conservatory"
prints = destination / "polaroids"
room.mkdir()
prints.mkdir()
rng = np.random.default_rng(122024)


def save(image, path):
    image.convert("RGB").save(path.with_suffix(".webp"), quality=93, method=5)


def noise(w, h):
    samples = rng.normal(size=(h, w)).astype("float32")
    return np.asarray(Image.fromarray(samples).resize((1024, 1024), Image.Resampling.BICUBIC))


def surface(name, values):
    save(Image.fromarray(values.clip(0, 255).astype("uint8")), room / name)


y, x = np.mgrid[:1024, :1024].astype("float32")
grain = noise(1024, 1024)
vein = noise(22, 42)
surface("plaster", 178 + grain * 9 + noise(189, 295) * 11 + vein * 5)
surface("stone", 156 + grain * 16 + vein * 23 + noise(93, 84) * 15
        - np.exp(-abs(noise(8, 6)) * 14) * 65)
surface("wool", 172 + grain * 15 + 21 * np.cos(1.93 * x + np.sin(y * .8))
        + 20 * np.cos(1.65 * y + np.cos(x * .84)))
u = x + noise(9, 4) * 8 + noise(63, 12) * 1.4
for cx, cy, radius in rng.uniform([0, 0, 9], [1024, 1024, 31], (14, 3)):
    d = np.hypot(x - cx, (y - cy) * .36) / radius
    u += (x - cx) * np.exp(-d * .69) * 1.5
surface("oak", 167 + 18 * noise(325, 48) + grain * 12 + 14 * np.sin(u * .12)
        - 34 * np.abs(np.cos(.39 * u)) ** 16)
diamond = np.abs(x % 96 - 48) + np.abs(y % 96 - 48)
border = np.minimum.reduce([x, y, 1023 - x, 1023 - y])
weave = (np.abs(diamond - 26) < 4) | (np.abs(border - 17) < 5) | (np.abs(border - 46) < 3)
rug = np.where(weave[..., None], [202, 164, 117], [107, 51, 39])
surface("runner", rug + grain[..., None] * 13)


def winter(index):
    # Six different miniature landscapes printed from the same limited palette.
    randomizer = random.Random(6211 + index)
    uniform = randomizer.uniform
    sky = [(13, 34, 63), (48, 27, 56), (12, 42, 51), (25, 46, 75),
           (43, 22, 57), (8, 28, 41), (20, 35, 62)][index]
    size = 1536
    frame = Image.new("RGB", (size, size))
    pen = ImageDraw.Draw(frame)
    for row in range(size):
        weight = min(1, row / 980) ** 2
        color = tuple(round(a + weight * (b - a)) for a, b in zip(sky, (121, 145, 173)))
        pen.line((0, row, size, row), color)
    moon_x = 318 + index * 141
    moon_y = 381 + 77 * math.sin(index * 2.4)
    pen.ellipse((moon_x-81, moon_y-81, moon_x+81, moon_y+81), "#ffeac4")
    for layer, shade in enumerate(["#697daa", "#455a7c", "#2b405e"]):
        ridge = [(0, size)]
        for j in range(65):
            level = 748 + layer*102 + 96*math.sin(j*.32+index+layer) + uniform(-54, 54)
            ridge.append((24*j, level))
        pen.polygon(ridge + [(size, size)], shade)
    pen.ellipse((-1600, 1024, 3020, 1740), "#a8b9cb")
    for layer in range(3):
        for _ in range(53 - 14*layer):
            px = uniform(0, size)
            base = 1000 + layer*157 + uniform(-47, 92)
            height = uniform(104, 374) + layer*59
            if abs(px - moon_x) < 280 and index < 6:
                continue
            for tier in range(8):
                top = base-height*(1-tier*.103)
                width = height*(.047+tier*.021)
                bottom = top+height*.29
                pen.polygon([(px, top), (px-width, bottom), (px+width, bottom)], "#142c3d")
                pen.polygon([(px, top), (px-width*.83, bottom-18),
                             (px+width*.62, bottom-26)], "#768ea6")
    if index < 6:
        for j in range(1 + index % 3):
            px = moon_x+(j-index%3*.5)*176
            base = 1100+int(uniform(-40, 60))
            pen.rectangle((px-79, base-127, px+79, base), "#71423c")
            pen.polygon([(px-100, base-124), (px, base-218), (px+100, base-124)], "#293249")
            pen.line([(px-105, base-124), (px, base-218), (px+105, base-124)], "#f5e8cf", 18)
            for k in [-43, 12]:
                pen.rectangle((px+k, base-89, px+k+27, base-47), "#ffcf76")
    for _ in range(1354):
        px, py, r = uniform(0, size), uniform(0, size), uniform(.4, 2.8)
        pen.ellipse((px-r, py-r, px+r, py+r), "#deecff")
    return frame


for index in range(6):
    print_image = winter(index)
    save(print_image.resize((768, 768), Image.Resampling.LANCZOS), prints / f"polaroid_{index+1}")

forest = winter(6)
save(forest.resize((2048, 1152)), room / "forest")
save(forest.crop((0, 294, 1536, 1254)), destination / "opening-wide")
save(forest.crop((384, 0, 1152, 1536)), destination / "opening-portrait")
# A separate procedural survey for the legacy skeleton.
lights = []
for i in range(208):
    height = 281 + i * 4
    radius = (height - 120) * .361
    lights.append([round(1360 + radius * math.sin(i * 2.39996)), height])
(room / "lights.json").write_text(json.dumps(lights), encoding="utf8")
