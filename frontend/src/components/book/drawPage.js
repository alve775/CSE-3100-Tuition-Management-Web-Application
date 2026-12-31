import { pageShape, STRIPS } from "./pageShape.js";

// How far the reader is from the book, in pixels. Closer makes a page that turns look larger.
const DISTANCE = 2600;

const shadeOf = (dark) => `rgb(20 26 38 / ${dark.toFixed(3)})`;

// Puts the strips of a page that turns in their places.
//
// sheet: the element in TurningBook.jsx that holds two shadows, and then the strips
// width: how wide a page is, in pixels
// eye: where the reader looks from, in widths of a page: 0 is above the fold, 0.5 is above the
//      middle of the right page
export function drawPage(sheet, progress, { width, eye }) {
  const { strips, shadow } = pageShape(progress);
  const [leftShadow, rightShadow, ...pieces] = sheet.children;

  for (const [element, reach] of [[leftShadow, shadow.left], [rightShadow, shadow.right]]) {
    element.style.transform = `scaleX(${reach.toFixed(4)})`;
    element.style.opacity = Math.min(1, reach * 4).toFixed(3);
  }

  strips.forEach(({ x, z, angle, shade }, i) => {
    const across = Math.cos(angle);
    const up = Math.sin(angle);
    const showsFront = (DISTANCE / width - z) * across - (eye - x) * up > 0;

    // The back starts at the other end of the strip and faces the other way. Otherwise its
    // text would be mirrored.
    const start = showsFront ? [x, z] : [x + across / STRIPS, z + up / STRIPS];
    const [left, height] = start.map((place) => (place * width).toFixed(2));
    const turned = (showsFront ? -angle : Math.PI - angle).toFixed(5);
    const [from, to] = showsFront ? shade : [shade[1], shade[0]];

    // Every strip gets the perspective itself. If a parent has it, Safari shows the page flat.
    const { style, classList } = pieces[i];
    const middle = (eye * width).toFixed(2);
    style.transform =
      `translate(${middle}px, 40%) perspective(${DISTANCE}px) translate(${-middle}px, -40%) ` +
      `translate3d(${left}px, 0, ${height}px) rotateY(${turned}rad)`;
    style.setProperty("--shade", `linear-gradient(90deg, ${shadeOf(from)}, ${shadeOf(to)})`);
    classList.toggle("shows-back", !showsFront);
  });
}
