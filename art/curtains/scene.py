"""The curtains as a 3D scene: cloth, rings, rod, light and camera.

One Blender unit is 100 units of shelf.css. x goes to the right, y into the wall and z up.
A curtain is described from its wall end: 0 is the wall end, and the numbers grow towards the
middle of the shelf. The right curtain is the same, mirrored.
"""
import math

import bpy
import numpy as np
from mathutils import Vector

# ---- Colours. Change them as you like. ---------------------------------------------------

CLOTH = "#1b2947"
SHEEN = "#7f95c8"  # the light that the fibres catch on the sides of the folds
GOLD = "#d9b878"  # the rule along the inner edges
BRASS = "#e8c583"  # the rod and the rings

# ---- Shape. After a change here, drawOpening.js needs new numbers. measure.py prints them. -

SHELF = 4.55  # from the middle of the shelf to its end
HALF = 4.26  # from the middle of the shelf to the wall end of the cloth
WALL_HEM = 0.090  # from the wall end to the first ring
LEADING_HEM = 0.243  # from the last ring to the inner edge
FULLNESS = 1.95  # how much cloth is in a closed fold, compared with its width
SPREAD = 0.27  # how much wider an open curtain gets below its rings
DRIFT = 0.12  # how far the folds move sideways on their way down
UNEVEN = 0.5  # how much deeper or flatter one fold is than the next

# The places of the seven rings. The closed curtains meet in the middle.
CLOSED_RINGS = np.linspace(0.145, HALF - LEADING_HEM, 7)
OPEN_RINGS = 0.115 + np.cumsum([0, 0.106, 0.088, 0.102, 0.086, 0.098, 0.090])
FOLD_LENGTH = (CLOSED_RINGS[1] - CLOSED_RINGS[0]) * FULLNESS

CLOTH_TOP, CLOTH_HEM = 5.68, 0.10
CLOTH_DROP = CLOTH_TOP - CLOTH_HEM
IN_FRONT = 0.13  # how far the cloth hangs in front of the rod
ROD_HEIGHT, ROD_RADIUS, ROD_END = 5.85, 0.042, 4.40

# ---- Camera. The picture is this part of the scene: left, right, bottom, top. --------------

FRAME = (-4.80, 4.80, -0.292, 5.98)
CAMERA_DISTANCE, CAMERA_HEIGHT = 18, 5.2

# What hangs in front of the rod looks a little further from the middle. The rings are moved
# by the same amount, so each one still sits on its fold.
SEEN = CAMERA_DISTANCE / (CAMERA_DISTANCE - IN_FRONT)


def smooth(start, end, x):
    """Goes from 0 at the start to 1 at the end, without a corner."""
    t = np.clip((x - start) / (end - start), 0, 1)
    return t * t * (3 - 2 * t)


# ---- One fold ------------------------------------------------------------------------------
# Seen from above, the cloth between two rings swings to the back and returns, like the bend of
# a river. The more it swings, the narrower and deeper the fold gets, but the cloth never gets
# longer. That is what makes it look like cloth.

STEPS = np.linspace(0, 1, 801)


def bend(swing):
    """How far a bend of length 1 goes sideways and to the back, at each step."""
    angle = -swing * np.sin(2 * np.pi * STEPS)
    middle = lambda values: np.concatenate([[0], np.cumsum((values[1:] + values[:-1]) / 2)])
    return middle(np.cos(angle)) / 800, middle(-np.sin(angle)) / 800


SWINGS = np.linspace(0.05, 2.16, 160)
WIDTHS = np.array([bend(swing)[0][-1] for swing in SWINGS])


def swing_for(width):
    """How much a bend of length 1 has to swing to be this wide."""
    return float(np.interp(-width, -WIDTHS, SWINGS))


# ---- A curtain -----------------------------------------------------------------------------


def wobble(random, count, down):
    """Slow waves along the drop, one line for each ring, so that no two folds are the same."""
    waves = np.zeros((count, len(down)))
    for j in (1, 2, 3):
        size = random.normal(size=(count, 1)) / j
        pace = random.uniform(0.55, 1.1, (count, 1))
        start = random.uniform(0, 6.28, (count, 1))
        waves += size * np.sin(np.pi * j * down * pace + start)
    return waves / 1.6


def add_curtain(side, state, cloth, brass):
    """Adds a curtain and its rings. side is "left" or "right", state is "closed" or "open"."""
    seed = 11 if side == "left" else 23
    random = np.random.default_rng(seed)
    rings = CLOSED_RINGS if state == "closed" else OPEN_RINGS
    down = np.linspace(0, 1, 200)  # from the top of the cloth to the hem

    sway = DRIFT * wobble(random, len(rings), down) * smooth(0.10, 0.9, down)
    sway[0] *= 0.5  # the wall end hangs straighter
    fullness = 1 + UNEVEN * wobble(random, len(rings), down) * smooth(0.05, 0.55, down)
    free = smooth(0.010, 0.30, down) ** 0.8  # 0 where the rings hold the cloth, 1 below that

    # Each part gives, for points along the cloth: the place sideways, the depth, the length of
    # cloth up to there, and how far the top edge hangs down.
    def wall_hem():
        """A narrow hem that turns back to the wall."""
        s = np.linspace(1, 0, 24, endpoint=False)[:, None]
        depth = 0.10 * s**2 * np.ones_like(down)
        return rings[0] - WALL_HEM * s + sway[0], depth, -1.1 * WALL_HEM * s, 0.35 * s**2

    def fold(i):
        """The cloth between ring i and the next one."""
        s = np.linspace(0, 1, 60, endpoint=False)[:, None]
        width = rings[i + 1] - rings[i]

        # At the rings it is pulled nearly flat.
        flat_x = width * (s - 0.80 / (2 * np.pi) * np.sin(2 * np.pi * s))
        to_ring = np.minimum(s, 1 - s)
        flat_depth = 0.165 * FOLD_LENGTH * (1 - np.exp(-((to_ring / 0.13) ** 2)))

        # Below that it hangs free. A very narrow fold would touch itself, so it swings less far.
        swing = swing_for(min(0.99, width / FOLD_LENGTH))
        x, depth = bend(min(swing, 1.72))
        free_x = np.interp(s, STEPS, x) * width / x[-1]
        free_depth = np.interp(s, STEPS, depth) * FOLD_LENGTH * (1 if swing <= 1.72 else 0.60)

        # Two folds share the sway and the fullness at their ring, so there is no crease.
        to_next = smooth(0, 1, s)
        between = lambda lines: lines[i] * (1 - to_next) + lines[i + 1] * to_next
        return (
            rings[i] + flat_x * (1 - free) + free_x * free + between(sway),
            (flat_depth * (1 - free) + free_depth * free) * between(fullness),
            (i + s) * FOLD_LENGTH,
            (1 - np.cos(2 * np.pi * s)) / 2,
        )

    def inner_edge():
        """One soft dip after the last ring, then a flat and straight hem that faces the room."""
        s = np.linspace(0, 1, 44)[:, None]
        dip = np.sin(np.pi * np.clip(s / 0.62, 0, 1)) ** 2
        depth = 0.105 * FOLD_LENGTH * dip * (0.45 + 0.55 * free) * fullness[-1]
        depth = depth + 0.02 * np.clip((s - 0.62) / 0.38, 0, 1)
        if side == "right":  # its hem lies on top of the left one
            depth = depth - 0.045 * smooth(0.45, 1, s)
        return (
            rings[-1] + LEADING_HEM * s + sway[-1] * (1 - smooth(0, 0.6, s)),
            depth,
            (len(rings) - 1) * FOLD_LENGTH + 0.34 * s,
            0.6 * dip,
        )

    parts = [wall_hem(), *(fold(i) for i in range(len(rings) - 1)), inner_edge()]
    x, depth, length, sag = (np.vstack(part) for part in zip(*parts))
    if state == "open":  # the hems keep their width
        x = x + np.clip(x, rings[0], rings[-1]) * SPREAD * smooth(0, 0.46, down)

    z = CLOTH_TOP - down * CLOTH_DROP
    z = z - 0.045 * sag * (1 - smooth(0, 0.22, down))  # the top edge hangs between the rings
    z = z - 0.010 * np.sin(length * 2.1 + seed) * down**4  # and the hem is not quite straight

    mirror = 1 if side == "left" else -1
    points = np.stack([mirror * (x - HALF), depth - IN_FRONT, z], -1)
    from_edge = length.max() - length
    curtain = add_net(points, np.broadcast_arrays(from_edge, down * CLOTH_DROP), side == "right")
    curtain.data.materials.append(cloth)

    tilt = np.random.default_rng(seed)  # the same for each ring, open or closed
    for ring in rings:
        add_ring(mirror * (ring - HALF) * SEEN, brass, tilt)


def add_net(points, places, flip):
    """Makes a piece of cloth from rows of points. places say where a point is on the cloth."""
    rows, columns = points.shape[:2]
    number = np.arange(rows * columns).reshape(rows, columns)
    corners = [number[:-1, :-1], number[1:, :-1], number[1:, 1:], number[:-1, 1:]]
    faces = np.stack(corners[::-1] if flip else corners, -1).reshape(-1, 4)

    mesh = bpy.data.meshes.new("cloth")
    mesh.from_pydata(points.reshape(-1, 3).tolist(), [], faces.tolist())
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    corner = np.empty(len(mesh.loops), int)
    mesh.loops.foreach_get("vertex_index", corner)
    on_cloth = np.stack(places, -1).reshape(-1, 2)[corner].astype(np.float32)
    mesh.uv_layers.new(name="UVMap").data.foreach_set("uv", on_cloth.ravel())
    mesh.update()

    thing = bpy.data.objects.new("cloth", mesh)
    bpy.context.collection.objects.link(thing)
    thickness = thing.modifiers.new("thickness", "SOLIDIFY")
    thickness.thickness, thickness.offset = 0.012, 0
    return thing


# ---- Rings and rod -------------------------------------------------------------------------


def finish(material):
    thing = bpy.context.object
    thing.data.materials.append(material)
    bpy.ops.object.shade_smooth()
    return thing


def add_ring(x, brass, random):
    """A ring on the rod, turned a little, with the small eye that holds the cloth."""
    radius, wire = 0.088, 0.0135
    turn = random.uniform(0.08, 0.25) * random.choice([-1, 1])
    bpy.ops.mesh.primitive_torus_add(
        major_radius=radius, minor_radius=wire, major_segments=64, minor_segments=16,
        location=(x, 0, ROD_HEIGHT + ROD_RADIUS + wire - radius),
        # The camera sees the outer rings from the side. This takes that away again.
        rotation=(0, math.pi / 2, turn - math.atan(x / CAMERA_DISTANCE)),
    )
    finish(brass)
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.022, minor_radius=0.0075,
        location=(x, 0, ROD_HEIGHT + ROD_RADIUS - 2 * radius - 0.012),
        rotation=(math.pi / 2, 0, 0),
    )
    finish(brass)


def add_ball(radius, x, y, brass, flat=1):
    bpy.ops.mesh.primitive_uv_sphere_add(
        radius=radius, segments=64, ring_count=40, location=(x, y, ROD_HEIGHT)
    )
    finish(brass).scale = (1, flat, 1)


def add_rod(brass):
    bpy.ops.mesh.primitive_cylinder_add(
        radius=ROD_RADIUS, depth=2 * ROD_END, vertices=64,
        location=(0, 0, ROD_HEIGHT), rotation=(0, math.pi / 2, 0),
    )
    finish(brass)
    for side in (-1, 1):
        add_ball(0.082, side * (ROD_END + 0.066), 0, brass)
        add_ball(0.108, side * (HALF + 0.040), 0.19, brass, flat=0.42)  # it holds the rod to the wall


def add_box(x, y, z, material):
    """A box from the first to the second number in each direction."""
    middle, size = zip(*(((a + b) / 2, b - a) for a, b in (x, y, z)))
    bpy.ops.mesh.primitive_cube_add(size=1, location=middle)
    box = bpy.context.object
    box.scale = size
    box.data.materials.append(material)
    return box


# ---- Materials -----------------------------------------------------------------------------


def colour(code):
    """A web colour as Blender wants it."""
    parts = [int(code[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts] + [1]


def new_material(name, **settings):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    surface = material.node_tree.nodes["Principled BSDF"]
    for key, value in settings.items():
        surface.inputs[key.replace("_", " ")].default_value = value
    return material, surface


def plain_material(code):
    return new_material("plain", Base_Color=colour(code), Roughness=1)[0]


def brass_material():
    return new_material("brass", Base_Color=colour(BRASS), Metallic=1, Roughness=0.27)[0]


def cloth_material():
    """Woven cloth with slubs, a stitched hem, and a gold rule along the inner edge."""
    material, surface = new_material(
        "cloth", Roughness=0.92, Specular_IOR_Level=0.25,
        Sheen_Weight=0.55, Sheen_Roughness=0.42, Sheen_Tint=colour(SHEEN),
    )
    tree = material.node_tree

    def add(kind, **settings):
        node = tree.nodes.new("ShaderNode" + kind)
        for key, value in settings.items():
            setattr(node, key, value)
        return node

    def math_(operation, *values):
        node = add("Math", operation=operation)
        for value, socket in zip(values, node.inputs):
            if isinstance(value, (int, float)):
                socket.default_value = value
            else:
                tree.links.new(value, socket)
        return node.outputs[0]

    def between(value, low, high):
        return math_("MULTIPLY", math_("GREATER_THAN", value, low), math_("LESS_THAN", value, high))

    def noise(place, scale, detail):
        node = add("TexNoise")
        node.inputs["Scale"].default_value = scale
        node.inputs["Detail"].default_value = detail
        tree.links.new(place, node.inputs["Vector"])
        return node.outputs["Fac"]

    place = add("UVMap").outputs[0]
    split = add("SeparateXYZ")
    tree.links.new(place, split.inputs[0])
    from_edge, from_top = split.outputs[0], split.outputs[1]

    # The weave: two crossed threads, with long slubs, and the seams at the top and the hem.
    thread = lambda way: math_("SINE", math_("MULTIPLY", way, 2 * math.pi / 0.026))
    weave = math_("MULTIPLY", math_("MULTIPLY", thread(from_edge), thread(from_top)), 0.5)
    stretched = add("Mapping")
    stretched.inputs["Scale"].default_value = (55, 2.2, 1)
    tree.links.new(place, stretched.inputs[0])
    slubs = math_("MULTIPLY", noise(stretched.outputs[0], 1, 3), 1.2)
    seams = math_(
        "ADD",
        between(from_top, 0.315, 0.327),
        between(from_top, CLOTH_DROP - 0.372, CLOTH_DROP - 0.360),
    )
    bumps = add("Bump")
    bumps.inputs["Strength"].default_value = 0.34
    bumps.inputs["Distance"].default_value = 0.012
    height = math_("SUBTRACT", math_("ADD", weave, slubs), math_("MULTIPLY", seams, 6))
    tree.links.new(height, bumps.inputs["Height"])
    tree.links.new(bumps.outputs[0], surface.inputs["Normal"])

    # Sockets 6 and 7 of a colour mix are its two colours, and output 2 is the result.
    dyed = add("Mix", data_type="RGBA", blend_type="MULTIPLY")
    dyed.inputs["Factor"].default_value = 0.30
    dyed.inputs[6].default_value = colour(CLOTH)
    tree.links.new(noise(place, 3.2, 5), dyed.inputs[7])
    rule = between(from_edge, 0.050, 0.080)
    painted = add("Mix", data_type="RGBA")
    tree.links.new(rule, painted.inputs[0])
    tree.links.new(dyed.outputs[2], painted.inputs[6])
    painted.inputs[7].default_value = colour(GOLD)
    tree.links.new(painted.outputs[2], surface.inputs["Base Color"])
    tree.links.new(math_("MULTIPLY", rule, 0.35), surface.inputs["Metallic"])
    return material


# ---- Light, camera and settings --------------------------------------------------------------


def use_graphics_chip(cycles):
    """Renders on the graphics chip of a Mac. Other computers use the processor, more slowly."""
    preferences = bpy.context.preferences.addons["cycles"].preferences
    try:
        preferences.compute_device_type = "METAL"
    except TypeError:
        return
    preferences.get_devices()
    for device in preferences.devices:
        device.use = device.type == "METAL"
    cycles.device = "GPU"


def add_light(place, target, size, power, tint):
    light = bpy.data.lights.new("light", "AREA")
    light.size, light.energy, light.color = size, power, tint
    lamp = bpy.data.objects.new("light", light)
    lamp.location = place
    lamp.rotation_euler = (Vector(target) - Vector(place)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(lamp)


def new_scene(width, samples):
    """An empty scene with the light and the camera, for a picture of this width."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    left, right, bottom, top = FRAME

    scene.render.engine = "CYCLES"
    use_graphics_chip(scene.cycles)
    scene.cycles.samples = samples
    scene.cycles.adaptive_threshold = 0.015
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.max_bounces, scene.cycles.diffuse_bounces = 8, 5
    scene.view_settings.view_transform = "Standard"
    scene.render.film_transparent = True
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.resolution_x = width
    scene.render.resolution_y = round(width * (top - bottom) / (right - left))

    lens = bpy.data.cameras.new("camera")
    lens.sensor_fit = "HORIZONTAL"
    lens.lens = 36 * CAMERA_DISTANCE / (right - left)
    lens.shift_y = ((bottom + top) / 2 - CAMERA_HEIGHT) / (right - left)
    camera = bpy.data.objects.new("camera", lens)
    camera.location = (0, -CAMERA_DISTANCE, CAMERA_HEIGHT)
    camera.rotation_euler = (math.pi / 2, 0, 0)
    scene.collection.objects.link(camera)
    scene.camera = camera

    # Soft light from all around, a warm lamp at the top left, and a weak cool one at the right.
    scene.world = bpy.data.worlds.new("room")
    scene.world.use_nodes = True
    room = scene.world.node_tree.nodes["Background"].inputs
    room[0].default_value, room[1].default_value = (0.93, 0.96, 1, 1), 0.55
    add_light((-9.5, -8.5, 10.5), (0, 0, 2.9), 4.2, 2300, (1, 0.965, 0.91))
    add_light((9, -10, 5), (0, 0, 2.5), 6, 260, (0.86, 0.92, 1))
    return scene
