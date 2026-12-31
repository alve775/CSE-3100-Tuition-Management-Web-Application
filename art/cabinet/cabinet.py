"""Makes the pictures of the card cabinet on the home page. All drawers are closed in them.

    ../curtains/.venv/bin/python cabinet.py          all three, straight into the website
    ../curtains/.venv/bin/python cabinet.py 6        only the one with 6 drawers in a row
    ../curtains/.venv/bin/python cabinet.py --try    smaller and quicker, only into out/
    ../curtains/.venv/bin/python cabinet.py --numbers    only prints the numbers for cabinet.css

There is one picture for a computer, one for a tablet and one for a phone, because fewer drawers
fit next to each other there. The light, the brass and the camera are those of the curtains.
One Blender unit is one --unit of cabinet.css. x goes to the right, y into the room and z up.
"""
import argparse
import math
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "curtains"))

import bpy
import numpy as np
from PIL import Image

import scene as curtains
from scene import add_box, colour, finish, new_material

OUT = HERE / "out"
WEBSITE = HERE.parents[1] / "frontend/src/assets/books"

# ---- Colours. Change them as you like. ---------------------------------------------------

DARK_WOOD, WOOD, LIGHT_WOOD = "#3a2113", "#5a3620", "#7d5031"
LABEL = "#d8cdb6"  # the light makes it a lot brighter

# ---- Shape. After a change here, run --numbers and put them at the top of cabinet.css. -----

ROWS = 2  # the website repeats the lower row when there are more subjects
DRAWER, HEIGHT = 1.40, 1.16  # the front of a drawer
RAIL = 0.085  # the wood between two drawers
FRAME = 0.16  # the wood around all of them, and how thick the top is
OVERHANG = 0.07  # how far the top sticks out at the sides
LEGS = 0.34
DEPTH = 2.4
SLIT = 0.012  # on each side of a drawer
FRONT = -0.06  # the front of the drawers, which stick out a little
RAIL_FRONT = 0.03
LABEL_WIDTH, LABEL_HEIGHT, LABEL_UP = 1.04, 0.38, 0.16  # LABEL_UP is above the middle
KNOB_DOWN = 0.27

TOP = LEGS + 2 * FRAME + ROWS * HEIGHT + (ROWS + 1) * RAIL  # where the top of the cabinet is

# ---- Camera -------------------------------------------------------------------------------

EYE_HEIGHT, EYE_DISTANCE = 7.4, 19
MARGIN = 0.04  # empty space around the cabinet in the picture

# How wide the pictures are, for each number of drawers in a row.
WIDTHS = {6: 2640, 3: 1660, 2: 1080}


def width_of(columns):
    return columns * DRAWER + (columns + 1) * RAIL + 2 * FRAME


# ---- Wood ---------------------------------------------------------------------------------


def walnut(random, along="x", light=1.0):
    """Walnut with its grain along x or z. Each piece is cut from another place of the tree."""
    material, surface = new_material(
        "walnut", Roughness=0.36, Specular_IOR_Level=0.45, Coat_Weight=0.35, Coat_Roughness=0.22
    )
    tree = material.node_tree
    add = lambda kind: tree.nodes.new("ShaderNode" + kind)
    link = tree.links.new

    def math_(operation, *values):
        node = add("Math")
        node.operation = operation
        for value, socket in zip(values, node.inputs):
            if isinstance(value, (int, float)):
                socket.default_value = value
            else:
                link(value, socket)
        return node.outputs[0]

    def noise(stretch, scale, detail, distortion=0, start=(0, 0, 0)):
        """Noise that is pulled out along the grain."""
        place = add("Mapping")
        place.inputs["Location"].default_value = start
        place.inputs["Scale"].default_value = stretch if along == "x" else stretch[::-1]
        link(add("TexCoord").outputs["Object"], place.inputs[0])
        node = add("TexNoise")
        node.inputs["Scale"].default_value = scale
        node.inputs["Detail"].default_value = detail
        node.inputs["Distortion"].default_value = distortion
        link(place.outputs[0], node.inputs["Vector"])
        return node.outputs["Fac"]

    # The rings of the tree are wide and wavy. The pores are short, fine and dark.
    rings = noise((0.07, 0.8, 0.95), 1.7, 2.5, 0.35, tuple(random.uniform(-20, 20, 3)))
    rings = math_("SINE", math_("MULTIPLY", rings, 46.0))
    pores = noise((0.9, 46, 46), 1.4, 3)
    tone = math_("MULTIPLY_ADD", rings, 0.085, 0.5)
    tone = math_("SUBTRACT", math_("MULTIPLY_ADD", pores, 0.55, tone), 0.27)

    stain = add("ValToRGB")
    ramp = stain.color_ramp.elements
    ramp[0].position, ramp[1].position = 0.22, 0.80
    middle = ramp.new(0.5)
    for element, code in zip((ramp[0], middle, ramp[-1]), (DARK_WOOD, WOOD, LIGHT_WOOD)):
        element.color = [part * light for part in colour(code)[:3]] + [1]
    link(tone, stain.inputs[0])
    link(stain.outputs[0], surface.inputs["Base Color"])

    bumps = add("Bump")
    bumps.inputs["Strength"].default_value = 0.12
    bumps.inputs["Distance"].default_value = 0.01
    link(pores, bumps.inputs["Height"])
    link(bumps.outputs[0], surface.inputs["Normal"])
    return material


def add_part(x, y, z, material, rounding=0.012):
    """A box with slightly rounded edges, which catch the light."""
    part = add_box(x, y, z, material)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if rounding:
        bevel = part.modifiers.new("rounding", "BEVEL")
        bevel.width, bevel.segments = rounding, 3
        bpy.ops.object.shade_smooth_by_angle(angle=0.6)
    return part


# ---- The cabinet --------------------------------------------------------------------------


def add_body(columns, random):
    """Everything except the fronts of the drawers."""
    half = width_of(columns) / 2
    wood = lambda **settings: walnut(random, **settings)
    left, right, floor, ceiling = FRAME - half, half - FRAME, LEGS + FRAME, TOP - FRAME

    add_part((-half, half), (0.02, DEPTH), (LEGS, floor), wood())
    add_part((-half - OVERHANG, half + OVERHANG), (-0.09, DEPTH), (ceiling, TOP), wood(), 0.03)
    for x in (-half, right):
        add_part((x, x + FRAME), (0, DEPTH), (LEGS, ceiling), wood(along="z"))
    for i in range(columns + 1):
        x = left + i * (DRAWER + RAIL)
        add_part((x, x + RAIL), (RAIL_FRONT, 0.4), (floor, ceiling), wood(along="z", light=0.8), 0.006)
    for j in range(ROWS + 1):
        z = floor + j * (HEIGHT + RAIL)
        add_part((left, right), (RAIL_FRONT, 0.4), (z, z + RAIL), wood(light=0.8), 0.006)
    for x in (-half + 0.12, half - 0.38):
        add_part((x, x + 0.26), (0.10, 0.36), (0, LEGS), wood(along="z"), 0.02)

    dark = new_material("inside", Base_Color=colour("#160d08"), Roughness=0.9)[0]
    add_part((left, right), (0.42, DEPTH), (floor, ceiling), dark, 0)


def add_front(x, z, wood, brass, paper):
    """The front of a drawer with its label and its knob. x and z are its middle."""
    side, up = DRAWER / 2 - SLIT, HEIGHT / 2 - SLIT
    add_part((x - side, x + side), (FRONT, 0.06), (z - up, z + up), wood, 0.02)

    front, edge = FRONT, 0.035  # edge is the width of the brass around the label
    wide, high, middle = LABEL_WIDTH / 2, LABEL_HEIGHT / 2, z + LABEL_UP
    add_box((x - wide, x + wide), (front - 0.006, front), (middle - high, middle + high), paper)
    for sign in (-1, 1):
        across = sorted((sign * high, sign * (high + edge)))
        along = sorted((sign * wide, sign * (wide + edge)))
        bar = (front - 0.032, front)
        add_part((x - wide - edge, x + wide + edge), bar, [middle + a for a in across], brass, 0.008)
        add_part([x + a for a in along], bar, (middle - high, middle + high), brass, 0.008)
        bpy.ops.mesh.primitive_uv_sphere_add(  # a small screw
            radius=0.018, location=(x + sign * (wide + edge / 2), front - 0.032, middle)
        )
        finish(brass)

    knob = z - KNOB_DOWN
    for radius, length, out in ((0.095, 0.02, 0.01), (0.034, 0.12, 0.07)):
        bpy.ops.mesh.primitive_cylinder_add(
            radius=radius, depth=length, vertices=48,
            location=(x, front - out, knob), rotation=(math.pi / 2, 0, 0),
        )
        finish(brass)
    bpy.ops.mesh.primitive_uv_sphere_add(
        radius=0.088, segments=48, ring_count=32, location=(x, front - 0.155, knob)
    )
    finish(brass).scale = (1, 0.62, 1)


def seen(z, y):
    """How high something is in the picture that is z high and y into the room."""
    return EYE_HEIGHT - (EYE_HEIGHT - z) * EYE_DISTANCE / (EYE_DISTANCE + y)


# The back edge of the top looks higher than the front edge, because we look down on it.
PICTURE_HEIGHT = seen(TOP, DEPTH) + MARGIN


def print_numbers():
    """The first lines of .cabinet-place in cabinet.css. There, everything counts from the top."""
    larger = EYE_DISTANCE / (EYE_DISTANCE + FRONT)  # what is closer to the camera
    down = lambda z, y: PICTURE_HEIGHT - seen(z, y)
    first_rail = LEGS + FRAME + RAIL / 2
    upper_edge = LEGS + FRAME + RAIL + HEIGHT - SLIT  # of the lowest drawers
    above = 0.032  # we also see a little of the upper side of a drawer

    one_more = width_of(1) - width_of(0)
    numbers = {
        "margin": MARGIN,
        "picture-height": PICTURE_HEIGHT,
        "rows-end": down(first_rail, RAIL_FRONT),
        "row-height": down(first_rail, RAIL_FRONT) - down(first_rail + HEIGHT + RAIL, RAIL_FRONT),
        "first-row": down(upper_edge + HEIGHT + RAIL, FRONT) - above,
        "second-row": down(upper_edge, FRONT) - above,
        "drawer-width": (DRAWER - 2 * SLIT) * larger,
        "drawer-height": (HEIGHT - 2 * SLIT) * larger + above,
        "drawer-distance": one_more * larger,
        "eye-distance": EYE_DISTANCE + FRONT,
        "eye-height": EYE_HEIGHT - PICTURE_HEIGHT,
    }
    print(f"  --width: calc(var(--columns) * {one_more:g} + {width_of(0) + 2 * OVERHANG:g});")
    for name, number in numbers.items():
        print(f"  --{name}: {round(number, 4):g};")


def make(columns, width, samples):
    half = width_of(columns) / 2
    side = half + OVERHANG + MARGIN
    curtains.FRAME = (-side, side, 0, PICTURE_HEIGHT)
    curtains.CAMERA_HEIGHT, curtains.CAMERA_DISTANCE = EYE_HEIGHT, EYE_DISTANCE
    scene = curtains.new_scene(width, samples)

    random = np.random.default_rng(4 + columns)
    add_body(columns, random)
    brass = curtains.brass_material()
    paper = new_material("paper", Base_Color=colour(LABEL), Roughness=0.9)[0]
    for row in range(ROWS):
        for column in range(columns):
            x = -half + FRAME + RAIL + DRAWER / 2 + column * (DRAWER + RAIL)
            z = LEGS + FRAME + RAIL + HEIGHT / 2 + row * (HEIGHT + RAIL)
            add_front(x, z, walnut(random), brass, paper)

    scene.render.filepath = str(OUT / f"cabinet-{columns}.png")
    bpy.ops.render.render(write_still=True)


def to_website(columns):
    picture = WEBSITE / f"cabinet-{columns}.webp"
    source = OUT / f"cabinet-{columns}.png"
    settings = ["-q", "80", "-alpha_q", "90", "-sharp_yuv"]
    subprocess.run(["cwebp", "-quiet", "-m", "6", *settings, str(source), "-o", str(picture)], check=True)
    print(f"{picture.name}: {picture.stat().st_size / 1000:.0f} kB, {Image.open(source).size}")


def main():
    options = argparse.ArgumentParser(description="Makes the pictures of the card cabinet.")
    options.add_argument("columns", nargs="*", type=int, choices=[[], *WIDTHS], metavar="drawers", help="6, 3 or 2")
    options.add_argument("--try", dest="quick", action="store_true", help="only small ones in out/")
    options.add_argument("--numbers", action="store_true", help="only the numbers for cabinet.css")
    chosen = options.parse_args()
    if chosen.numbers:
        print_numbers()
        return
    if not chosen.quick and not shutil.which("cwebp"):
        sys.exit("cwebp is missing. Install it first, on a Mac with: brew install webp")

    OUT.mkdir(exist_ok=True)
    for columns in chosen.columns or WIDTHS:
        width = WIDTHS[columns]
        make(columns, width // 2 if chosen.quick else width, 16 if chosen.quick else 64)
        if not chosen.quick:
            to_website(columns)


if __name__ == "__main__":
    main()
