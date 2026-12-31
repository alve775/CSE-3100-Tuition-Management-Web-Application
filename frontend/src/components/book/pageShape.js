// The bend of a page while it turns.
//
// Seen from below, a page is a line that starts at the fold of the book. It is cut into strips.
// Each strip is straight, and together they look bent. Lengths are in widths of a page:
//
//             z, towards the reader
//             |  .--.
//             | /    \
//             |/      ' the outer edge
//   ----------+----------> x
//   left page   right page
//
// "progress" goes from 0, where the page lies on the right, to 1, where it lies on the left.

export const STRIPS = 16;

// People turn a page by its outer edge, so that part is ahead of the rest.
const LEAD = 0.5;

// How dark a page gets where it stands upright
const SHADE = 0.17;

const between = (low, high, value) => Math.min(high, Math.max(low, value));

// The angle at a place between the fold (0) and the outer edge (1)
function angleAt(progress, place) {
  const t = between(0, 1, progress * (1 + LEAD) - LEAD * (1 - place));
  return Math.PI * t * t * (3 - 2 * t);
}

const shadeAt = (progress, place) => SHADE * Math.sin(angleAt(progress, place)) ** 2;

// strips: for each one, where it starts (x and z), its angle, and how dark it is at both ends
// shadow: how much of the left and the right page is in the shadow of this one, from 0 to 1
export function pageShape(progress) {
  let x = 0;
  let z = 0;
  let furthestLeft = 0;
  let furthestRight = 0;
  let highest = 0;

  const strips = Array.from({ length: STRIPS }, (_, i) => {
    const angle = angleAt(progress, (i + 0.5) / STRIPS);
    const strip = {
      x,
      z,
      angle,
      shade: [shadeAt(progress, i / STRIPS), shadeAt(progress, (i + 1) / STRIPS)],
    };
    x += Math.cos(angle) / STRIPS;
    z += Math.sin(angle) / STRIPS;
    furthestLeft = Math.min(furthestLeft, x);
    furthestRight = Math.max(furthestRight, x);
    highest = Math.max(highest, z);
    return strip;
  });

  // The shadow comes out below the page as soon as there is some air between them.
  const air = Math.min(1, highest * 8);
  const reach = (furthest) => air < 1e-9 ? 0 : air * between(0, 1, furthest + 0.35 * z);
  return { strips, edge: x, shadow: { left: reach(-furthestLeft), right: reach(furthestRight) } };
}

// Where the outer edge is: 1 is the edge of the right page, and -1 that of the left one.
export const edgeAt = (progress) => pageShape(progress).edge;

// The other way round: how far the page is when its outer edge is at x. The edge only ever
// moves to the left, so cutting the possible part in half again and again finds the place.
export function progressAt(x) {
  let low = 0;
  let high = 1;
  if (x >= 1) return low;
  if (x <= -1) return high;
  for (let i = 0; i < 16; i++) {
    const middle = (low + high) / 2;
    if (edgeAt(middle) > x) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}
