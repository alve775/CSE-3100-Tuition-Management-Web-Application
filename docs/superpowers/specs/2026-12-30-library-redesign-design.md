# Library redesign

Chosen on 30 December 2026 from three mockups (Library, Watch dial, Studio).

## Why

The old site looked like a starter project. The new one should feel premium, minimal and
quietly luxurious, and still be easy to read.

## The idea

Every course is a clothbound book with gold lettering. The home page is a shelf. Opening a
course opens its book. This one idea carries the design, and everything around it stays quiet.

## Rules

- **Colours** are the variables at the top of `frontend/src/App.css`: a pale stone wall, dark ink,
  deep navy, white paper, and gold that is only used on cloth. The curtain rod is brass.
- **Type:** Libre Caslon Display for headings, Libre Caslon Text on book pages, Albert Sans for
  everything else. Only the name on the library card is in La Belle Aurore, because a person writes it.
- **Shapes:** square corners (2px). No floating cards, gradients, coloured labels or icons as decoration.
  The cards from the cabinet and the library card are real things made of paper, so they look like them.
- **Words:** plain sentences, sentence case, no exclamation marks. A button says what it does and keeps
  the same name everywhere: "Log in", "Log out", "Create account", "Browse courses".
- **Movement:** two things move by themselves. The curtains in front of the shelf open once after a login
  (in each tab), and the book opens on a course page. Everything else waits for a person: a page turns, a drawer
  slides out, a stamp comes down on the library card. All of it is off for people who ask their device for
  less movement.
- **Honest:** no invented reviews, numbers or features. No button without something behind it.

## How it is built

- The original shelf image has been replaced by individual CSS book spines so the shelf can
  hold exactly the courses a person teaches or takes. The covers still use `cover-*.webp`.
- The curtains are rendered like the covers: heavy navy cloth on brass rings, with two gold rules where
  the halves meet, like the rules on the spines. There is one picture closed and one open. To open them,
  `drawOpening.js` slides the rings along the rod and pushes the folds of the first picture together
  until they are those of the second. Without WebGL one picture fades into the other. The 3D scene
  behind the pictures is in `art/curtains/`.
- What is below the shelf is described in [More on the landing page](2027-01-01-landing-page-design.md).
- The cloth depends on a course's place in the list. The symbol depends on words in its title or category.
- `CoursesContext` loads the list once for all pages.
- The list of lessons in a book is set like a table of contents, but each line ends with the length of the
  video. It has no page numbers, because there are no pages.
- New public API route: `GET /api/course/:id/lectures` gives lesson titles, descriptions and lengths, never the video.

## Not included

Watching lessons, enrolling and paying, and an admin page. A course page therefore has no "Start" button yet.

All of this except paying came right after it, see [Teaching and learning](2026-12-30-teaching-and-learning-design.md).

## Other choices

- **Watch dial:** the most luxurious, but dark pages are tiring to read.
- **Studio:** the most minimal, but every course would need its own 3D picture.
