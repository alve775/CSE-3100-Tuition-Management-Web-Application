"""Prints what drawOpening.js and shelf.css have to know about the pictures."""
import math

import bpy
import numpy as np

import scene as curtains
from scene import CAMERA_DISTANCE, CAMERA_HEIGHT, CLOSED_RINGS, FRAME, HALF, OPEN_RINGS, SEEN, SHELF

LEFT, RIGHT, BOTTOM, TOP = (100 * side for side in FRAME)
WALL_END = 100 * -HALF - LEFT


def rings_in_picture(places):
    """How far the rings are from the wall end. The cloth hangs from them at the same places."""
    return np.round(100 * (HALF - (HALF - places) * SEEN), 1)


def cloth_in_picture(state):
    """Where the cloth is in the picture: how far from the wall end, and how far from the top."""
    curtains.new_scene(100, 1)
    plain = curtains.plain_material("#ffffff")
    points = []
    for side in ("left", "right"):
        curtains.add_curtain(side, state, plain, plain)
    for thing in bpy.data.objects:
        if thing.name.startswith("cloth"):
            place = np.array([corner.co for corner in thing.data.vertices])
            closer = 100 * CAMERA_DISTANCE / (CAMERA_DISTANCE + place[:, 1])
            sideways = place[:, 0] * closer * np.sign(place[:, 0].mean())
            height = 100 * CAMERA_HEIGHT + (place[:, 2] - CAMERA_HEIGHT) * closer
            points.append((100 * HALF - sideways, TOP - height))
    return np.concatenate(points, 1)


def main():
    rings = {
        "CLOSED": rings_in_picture(CLOSED_RINGS),
        "OPEN": rings_in_picture(OPEN_RINGS),
        "OPEN_BELOW": rings_in_picture(OPEN_RINGS * (1 + curtains.SPREAD)),
    }
    closed, opened = cloth_in_picture("closed"), cloth_in_picture("open")
    wall_hem = max(rings["CLOSED"][0] - closed[0].min(), rings["OPEN"][0] - opened[0].min())
    leading_hem = closed[0].max() - rings["CLOSED"][-1]
    lowest = max(closed[1].max(), opened[1].max()) / (TOP - BOTTOM)
    covered = (opened[0].max() + 100 * (SHELF - HALF)) / (200 * SHELF)

    print("Paste these into frontend/src/components/book/drawOpening.js:\n")
    print(f"const PICTURE = {RIGHT - LEFT:.0f};")
    print(f"const WALL_END = {WALL_END:.0f};")
    for name, places in rings.items():
        print(f"const {name} = [{', '.join(f'{place:g}' for place in places)}];")
    print(f"const WALL_HEM = {math.ceil(wall_hem)};")
    print(f"const LEADING_HEM = {leading_hem:.1f};")
    print(f"const HEM = {math.ceil(1000 * lowest) / 1000};")
    print(f"\nThe open curtains cover {covered:.1%} of the shelf on each side.")
    print("In shelf.css, --clear-of-curtains has to be a little more than that.")


if __name__ == "__main__":
    main()
