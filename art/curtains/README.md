# The curtains in 3D

The three curtain pictures on the home page are made from this 3D scene: the rod, the curtains closed, and the curtains open. The website itself does not use this folder. You only need it to change how the curtains look.

## Set it up once

You need Python 3.13 and `cwebp`. On a Mac, `brew install python@3.13 webp` installs both. Then run this in `art/curtains/`:

```sh
python3.13 -m venv .venv
.venv/bin/pip install bpy==5.3.1 pillow --extra-index-url https://download.blender.org/pypi/
```

`bpy` is Blender as a Python package. The folder `.venv` takes about 800 MB, and git ignores it.

## Make new pictures

1. Change something in `scene.py`. The colours are at the top, and the shape comes right after them.
2. Run `.venv/bin/python render.py --try`. After a few seconds there are small pictures in `out/` for a first look.
3. Run `.venv/bin/python render.py`. It makes the real pictures and puts them into `frontend/src/assets/books/`. This takes about 20 seconds on a Mac with an M4 Pro.

To make only one of them, add its name to the command: `rod`, `closed` or `open`.

## If you changed the shape

`frontend/src/components/book/drawOpening.js` moves the cloth from the closed picture to the open one, so it has to know where the rings and the hems are. Run `.venv/bin/python measure.py` and paste the numbers it prints over the same ones at the top of that file.

It also prints how much of the shelf the open curtains cover. `--clear-of-curtains` in `shelf.css` has to be a little more than that, or the curtains hide the edge of the first and the last book. New colours don't need any of this.
