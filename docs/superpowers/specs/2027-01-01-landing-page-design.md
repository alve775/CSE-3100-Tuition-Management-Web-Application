# More on the landing page

Asked for on 1 January 2027: "I want something more in the landing page". Three ideas were drawn into the
real page as pictures, and all three were chosen. The curtains and the shelf stay as they are.

## Why

Below the shelf, the page only listed things. A visitor had nothing to try and no reason to stay, and the
page simply stopped. Instructors and admins saw only two sections.

## The three parts

The page now goes: the shelf, the book, "Available in the library", the card cabinet, the library card.

### 1. A book to leaf through ("Look inside")

- It replaces the open book that could not be turned. Visitors and new students first see how the site
  works, then every course in the library. Students, instructors and admins see their own courses.
- Left page: title, description, teacher, length, price and a button. Right page: the first 8 lessons, and
  then a line such as "4 more lessons". Whoever may watch a course opens its lessons from here.
- For a student the book is open at the first course that is not finished.
- Arrows below the book, and the outer edge of a page can be clicked or dragged. The corner lifts a little
  below the mouse, so people see that it turns. On a phone you swipe, and one page is shown at a time.
- The title of the course stands between the arrows. There are no page numbers.
- The course index above the book opens any course in it directly. On a phone it opens the
  title page first. The index follows the reader when they turn the pages.
- Every page has the same height, so the site does not jump. Long texts are cut, and the course page has
  all of them.

### 2. A card cabinet ("Look it up")

- One drawer for every category. The empty drawers are only decoration. A drawer slides out and its
  courses stand on top of the cabinet as index cards. The first one is open from the start.
- The cards lift and fan out when a drawer opens. They slip back into it as it closes.
  Their links become inactive as soon as the drawer starts closing. With reduced motion the
  change is immediate.
- 6 drawers in a row on a computer, 3 on a tablet and 2 on a phone. More subjects make more rows.
- A drawer shows at most 8 courses. The last card then leads to the whole list of that category.
- Without courses there is no cabinet.

### 3. A library card, at the end

- The inside of the back cover, with a card in a pocket. A visitor writes a name on it, the date is
  stamped, and "Create account" takes the name along to the form.
- Whoever is logged in sees their own card with the date they joined, and a link to the account.

## Rules

The ones of the [library redesign](2026-12-30-library-redesign-design.md), and for movement: a page, a
drawer, a card or a stamp only moves when somebody does something. With less movement switched on, all of
them change at once.

## How it is built

- **Page:** `pageShape.js` calculates the bend. The page is cut into upright strips, and each strip has its
  own `perspective()`, because Safari does not pass it on through a wrapper. It only exists while a page turns.
- **Cabinet:** the closed cabinet is a rendered picture (`art/cabinet/`). An open drawer is made of a few flat
  pieces in CSS 3D. Its front is cut out of the same picture, so a closed one cannot be told apart from it.
  With more subjects, the second row of the picture is repeated.
- **Card:** ordinary HTML. The name is written in La Belle Aurore, a new font of 18 kB.
- **Illustration:** the library on the guide and the card pocket is one drawing in
  `frontend/src/assets/books/library.svg`.

## Other choices

- **One picture for every open drawer:** looks the best, but needs one for each drawer and size, and
  nothing could slide.
- **A library for turning pages:** all of them draw the pages as pictures or need fixed sizes. Here the text
  has to stay text.
- **Reviews or numbers about the library:** there are none, and this site does not make them up.
