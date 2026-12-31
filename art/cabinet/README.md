# The card cabinet in 3D

The cabinet with the drawers on the home page is made from this 3D scene. There are three pictures of it, with 6, 3 and 2 drawers in a row, and all drawers are closed. The website itself does not use this folder. You only need it to change how the cabinet looks.

## Set it up once

It uses the same tools as the curtains. Follow "Set it up once" in [`art/curtains/README.md`](../curtains/README.md). It is one installation for both.

## Make new pictures

Run these in `art/cabinet/`:

1. Change something in `cabinet.py`. The colours are at the top, and the shape comes right after them.
2. Run `../curtains/.venv/bin/python cabinet.py --try`. After a few seconds there are small pictures in `out/` for a first look.
3. Run `../curtains/.venv/bin/python cabinet.py`. It makes the real pictures and puts them into `frontend/src/assets/books/`. This takes about 20 seconds on a Mac with an M4 Pro.

To make only one of them, add its number of drawers to the command: `6`, `3` or `2`.

The light and the brass come from `art/curtains/scene.py`. If you change them there, make the pictures of both again.

## If you changed the shape

A drawer that slides out is not in the pictures. `frontend/src/pages/home/cabinet.css` makes it out of a few flat pieces, so it has to know where the drawers are. Run `../curtains/.venv/bin/python cabinet.py --numbers` and paste what it prints over the same lines at the top of `.cabinet-place` in that file. New colours don't need this.
