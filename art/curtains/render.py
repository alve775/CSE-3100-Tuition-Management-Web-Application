"""Makes the curtain pictures of the home page: the rod, the closed curtains and the open ones.

    .venv/bin/python render.py             all three, straight into the website
    .venv/bin/python render.py closed      only one of them
    .venv/bin/python render.py --try       smaller and quicker, only into out/, for a first look
"""
import argparse
import shutil
import subprocess
import sys
from pathlib import Path

import bpy
import numpy as np
from PIL import Image

import scene as curtains
from scene import FRAME, SHELF, smooth

HERE = Path(__file__).resolve().parent
OUT = HERE / "out"
WEBSITE = HERE.parents[1] / "frontend/src/assets/books"

# The shadow is a layer of its own, so it looks right on the wall and on the wood.
SHADOW = (18, 24, 40)
ON_WALL, ON_SHELF = 0.23, 0.44  # how dark it is
WALL = 0.62  # how far the wall is behind the rod


def save(scene, name):
    scene.render.filepath = str(OUT / f"{name}.png")
    bpy.ops.render.render(write_still=True)


def save_shadow(scene, name, things):
    """Saves only the shadow of these things on the wall and on the shelf."""
    for thing in things:
        thing.is_holdout = False
        thing.visible_camera = False
    plaster = curtains.plain_material("#dfe4e2")
    wall = curtains.add_box((-30, 30), (WALL, WALL + 0.1), (0, 30), plaster)
    shelf = curtains.add_box((-SHELF, SHELF), (-0.35, WALL), (-0.24, 0), plaster)
    wall.is_shadow_catcher = shelf.is_shadow_catcher = True
    scene.render.resolution_percentage = 40  # a shadow is soft, so it can be small
    scene.cycles.samples = 48
    save(scene, f"{name}-shadow")


def opacity(name, size):
    picture = Image.open(OUT / f"{name}.png").resize(size, Image.BICUBIC)
    return np.asarray(picture).astype(float)[..., 3] / 255


def shadow_layer(name, size):
    """The shadow as a picture that is see-through where there is none."""
    # The corner between the shelf and the wall is a little dark by itself. Take that away.
    bare = np.maximum(1 - opacity("nothing-shadow", size), 0.05)
    dark = np.clip(1 - (1 - opacity(f"{name}-shadow", size)) / bare - 0.02, 0, 1)

    left, right, bottom, top = FRAME
    x, y = np.linspace(0, 1, size[0])[None, :], np.linspace(0, 1, size[1])[:, None]
    sideways, height = np.abs(left + (right - left) * x), top - (top - bottom) * y
    # Beside the shelf only the wall has a shadow, and it is gone before the picture ends.
    beside = smooth(4.16, 4.46, sideways)
    dark = dark * (1 - beside + beside * smooth(0.10, 1.9, height))
    dark = dark * smooth(0, 0.045, x) * smooth(0, 0.045, 1 - x)
    dark = dark * smooth(0, 0.02, y) * smooth(0, 0.015, 1 - y)
    strength = ON_SHELF + (ON_WALL - ON_SHELF) * smooth(0.12, 0.55, height)

    layer = np.empty((*dark.shape, 4))
    layer[..., :3], layer[..., 3] = SHADOW, dark * strength
    return layer


def put_over(front, back):
    """Lays one see-through picture over another. Colours go to 255, opacity to 1."""
    cover, below = front[..., 3:], back[..., 3:] * (1 - front[..., 3:])
    opaque = cover + below
    mixed = (front[..., :3] * cover + back[..., :3] * below) / np.maximum(opaque, 1e-6)
    return np.concatenate([mixed, opaque * 255], -1).round().clip(0, 255).astype(np.uint8)


def make(name, width, samples):
    """Renders the rod or the curtains, and puts their shadow below them."""
    scene = curtains.new_scene(width, samples)
    brass = curtains.brass_material()
    if name != "rod":
        cloth = curtains.cloth_material()
        for side in ("left", "right"):
            curtains.add_curtain(side, name, cloth, brass)
    hung = set(bpy.data.objects)
    curtains.add_rod(brass)
    rod = set(bpy.data.objects) - hung

    for thing in rod:  # the rod is a picture of its own, so in the others it only leaves a gap
        thing.is_holdout = name != "rod"
    save(scene, f"{name}-alone")
    for thing in rod:  # it darkens the rings behind it, but its shadow on the wall is not theirs
        thing.visible_shadow = name == "rod"
    save_shadow(scene, name, [thing for thing in bpy.data.objects if thing.type == "MESH"])

    picture = np.asarray(Image.open(OUT / f"{name}-alone.png")).astype(float)
    picture[..., 3] /= 255
    size = picture.shape[1], picture.shape[0]
    Image.fromarray(put_over(picture, shadow_layer(name, size))).save(OUT / f"{name}.png")


def cut_rod():
    """Keeps only the strip with the rod. Its shadow fades out before the strip ends."""
    strip = np.array(Image.open(OUT / "rod.png").crop((0, 0, 1800, 60))).astype(float)
    strip[..., 3] *= 1 - smooth(45, 58, np.arange(60))[:, None]
    strip[..., 3][strip[..., 3] < 1.5] = 0
    Image.fromarray(strip.round().astype(np.uint8)).save(OUT / "rod-strip.png")


def to_website(name):
    if name == "rod":
        cut_rod()
        source, target = "rod-strip", "curtain-rod"
        settings = ["-near_lossless", "40"]  # normal compression leaves a green tint on the brass
    else:
        source, target = name, f"curtains-{name}"
        settings = ["-q", "84", "-alpha_q", "90", "-sharp_yuv"]
    picture = WEBSITE / f"{target}.webp"
    command = ["cwebp", "-quiet", "-m", "6", *settings, str(OUT / f"{source}.png"), "-o", str(picture)]
    subprocess.run(command, check=True)
    print(f"{picture.name}: {picture.stat().st_size / 1000:.0f} kB")


def main():
    options = argparse.ArgumentParser(description="Makes the curtain pictures of the home page.")
    options.add_argument("names", nargs="*", metavar="picture", help="rod, closed or open")
    options.add_argument("--try", dest="quick", action="store_true", help="only a small one in out/")
    chosen = options.parse_args()
    names = chosen.names or ["rod", "closed", "open"]
    if wrong := set(names) - {"rod", "closed", "open"}:
        options.error(f"there is no picture called {', '.join(sorted(wrong))}")
    if not chosen.quick and not shutil.which("cwebp"):
        sys.exit("cwebp is missing. Install it first, on a Mac with: brew install webp")

    width, samples = (900, 16) if chosen.quick else (1800, 56)
    OUT.mkdir(exist_ok=True)
    save_shadow(curtains.new_scene(width, samples), "nothing", [])
    for name in names:
        make(name, width, samples)
        if not chosen.quick:
            to_website(name)
    print(f"The pictures are in {OUT}")


if __name__ == "__main__":
    main()
