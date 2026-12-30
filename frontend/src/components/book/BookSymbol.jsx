import PropTypes from "prop-types";

const dot = (x, y) => (
  <circle key={`${x} ${y}`} cx={x} cy={y} r=".095" fill="currentColor" stroke="none" />
);

// Every symbol fits in a square from -1 to 1, with 0,0 in the middle.
const drawings = {
  code: <path d="M-.28-.36-.7 0-.28.36M.28-.36.7 0 .28.36M.13-.55-.13.55" />,
  tree: (
    <>
      <path d="M-.42 0 0-.6.42 0M-.66.58-.42 0-.2.58M.2.58.42 0 .66.58" />
      {[[0, -0.6], [-0.42, 0], [0.42, 0], [-0.66, 0.58], [-0.2, 0.58], [0.2, 0.58], [0.66, 0.58]].map(
        ([x, y]) => dot(x, y)
      )}
    </>
  ),
  sphere: [0, 20, 40, 60, 80, 100, 120, 140, 160].map((angle) => (
    <ellipse
      key={angle}
      rx=".7"
      ry={0.7 * Math.abs(Math.cos((angle * Math.PI) / 180))}
      transform={`rotate(${angle})`}
    />
  )),
  atom: (
    <>
      {[0, 60, 120].map((angle) => (
        <ellipse key={angle} rx=".72" ry=".26" transform={`rotate(${angle})`} />
      ))}
      {dot(0, 0)}
    </>
  ),
  ring: (
    <>
      <path d="M0-.68.59-.34V.34L0 .68-.59.34V-.34Z" />
      <circle r=".36" />
    </>
  ),
  leaf: <path d="M0 .75V-.2M0-.72C.62-.3.55.3 0 .5-.55.3-.62-.3 0-.72ZM0 .22.28-.04M0 .22-.28-.04M0-.08.2-.28M0-.08-.2-.28" />,
  bars: <path d="M-.7.6H.7M-.5.6V.1H-.24V.6M-.13.6V-.22H.13V.6M.24.6V-.58H.5V.6" />,
  gate: <path d="M-.4-.45H0A.45.45 0 0 1 0 .45H-.4ZM-.75-.2H-.4M-.75.2H-.4M.45 0H.75" />,
  lines: <path d="M-.7-.45H.7M-.7-.15H.7M-.7.15H.7M-.7.45H.2" />,
  star: (
    <>
      <path d="M0-.75.16-.16.75 0 .16.16 0 .75-.16.16-.75 0-.16-.16Z" />
      <path d="M.32-.32.45-.45M.32.32.45.45M-.32.32-.45.45M-.32-.32-.45-.45" />
    </>
  ),
};

// A course's symbol, in the colour of the text around it. It has to be inside an <svg>.
const BookSymbol = ({ name, lineWidth }) => (
  <g fill="none" stroke="currentColor" strokeWidth={lineWidth} strokeLinejoin="round" strokeLinecap="round">
    {drawings[name]}
  </g>
);

BookSymbol.propTypes = {
  name: PropTypes.oneOf(Object.keys(drawings)).isRequired,
  lineWidth: PropTypes.number.isRequired,
};

export default BookSymbol;
