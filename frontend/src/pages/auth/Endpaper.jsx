import { useId } from "react";
import "./endpaper.css";
import BookSymbol from "../../components/book/BookSymbol.jsx";

// The size of one cell of the pattern
const WIDTH = 92;
const HEIGHT = 138;

// Every second row of cells. Their outlines are also the edges of the rows in
// between, so this is the whole net. Parts outside the tile are cut off.
const outlines = [0, 1, 2].flatMap((column) =>
  [0, 1].map((row) => [WIDTH * (column + 0.25), HEIGHT * (row + 0.25)])
);

const symbols = [
  ["leaf", 0.25, 0.25],
  ["atom", 1.25, 0.25],
  ["star", 0.75, 0.75],
  ["ring", 1.75, 0.75],
];

// The decorated sheet inside the cover of a book. It fills the box it is in.
const Endpaper = () => {
  // The pattern needs a name that nothing else on the page has
  const id = useId();

  return (
    <div className="endpaper" aria-hidden="true">
      <svg width="100%" height="100%">
        <defs>
          <path
            id={`${id}-cell`}
            d={`M0-${HEIGHT / 2}
              c0 ${HEIGHT / 4} ${WIDTH / 2} ${HEIGHT / 4} ${WIDTH / 2} ${HEIGHT / 2}
              s-${WIDTH / 2} ${HEIGHT / 4}-${WIDTH / 2} ${HEIGHT / 2}
              c0-${HEIGHT / 4}-${WIDTH / 2}-${HEIGHT / 4}-${WIDTH / 2}-${HEIGHT / 2}
              s${WIDTH / 2}-${HEIGHT / 4} ${WIDTH / 2}-${HEIGHT / 2}`}
          />
          {/* This puts a leaf exactly in the middle of the page,
              so opposite sides of the page cut the pattern in the same place. */}
          <pattern
            id={id}
            x="50%"
            y="50%"
            width={WIDTH * 2}
            height={HEIGHT}
            patternUnits="userSpaceOnUse"
            patternTransform={`translate(${-WIDTH / 4} ${-HEIGHT / 4})`}
          >
            <g fill="none" stroke="currentColor" strokeWidth="0.8" opacity="0.6">
              {outlines.map(([x, y]) => (
                <use key={`${x} ${y}`} href={`#${id}-cell`} x={x} y={y} />
              ))}
            </g>
            {symbols.map(([name, x, y]) => (
              <g key={name} transform={`translate(${WIDTH * x} ${HEIGHT * y}) scale(17)`}>
                <BookSymbol name={name} lineWidth={0.055} />
              </g>
            ))}
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id})`} />
      </svg>
    </div>
  );
};

export default Endpaper;
