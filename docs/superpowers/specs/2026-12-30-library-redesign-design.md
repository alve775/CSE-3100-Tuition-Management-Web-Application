# Library redesign

Chosen on 30 December 2026 from three mockups (Library, Watch dial, Studio).

## Why

The old site looked like a starter project. The new one should feel premium, minimal and
quietly luxurious, and still be easy to read.

## The idea

Every course is a clothbound book with gold lettering. The home page is a shelf. Opening a
course opens its book. This one idea carries the design, and everything around it stays quiet.

## Rules

- **Colours** are the variables at the top of `frontend/src/App.css`: a grey-green wall, dark ink,
  deep green, white paper, and gold that is only used on cloth.
- **Type:** Libre Caslon Display for headings, Libre Caslon Text on book pages, Albert Sans for
  everything else.
- **Shapes:** square corners (2px). No floating cards, gradients, coloured labels or icons as decoration.
- **Words:** plain sentences, sentence case, no exclamation marks. A button says what it does and keeps
  the same name everywhere: "Log in", "Log out", "Create account", "Browse courses".
- **Movement:** one moment, the book opening on a course page. It is off for people who ask their
  device for less movement.
- **Honest:** no invented reviews, numbers or features. No button without something behind it.

## How it is built

- The original shelf image has been replaced by individual CSS book spines so the shelf can
  hold exactly the courses a person teaches or takes. The covers still use `cover-*.webp`.
- The cloth depends on a course's place in the list. The symbol depends on words in its title or category.
- `CoursesContext` loads the list once for all pages.
- New public API route: `GET /api/course/:id/lectures` gives lesson titles and descriptions, never the video.

## Not included

Watching lessons, enrolling and paying, and an admin page. A course page therefore has no "Start" button yet.

All of this except paying came right after it, see [Teaching and learning](2026-12-30-teaching-and-learning-design.md).

## Other choices

- **Watch dial:** the most luxurious, but dark pages are tiring to read.
- **Studio:** the most minimal, but every course would need its own 3D picture.
