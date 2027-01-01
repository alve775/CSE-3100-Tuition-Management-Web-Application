import { useEffect, useRef } from "react";
import { playSound } from "../../librarySounds.js";
import PropTypes from "prop-types";
import { useMediaQuery } from "../../useMediaQuery.js";
import { STRIPS } from "./pageShape.js";
import { usePageTurn } from "./usePageTurn.js";
import "./book.css";
import "./turningBook.css";

const strips = Array.from({ length: STRIPS }, (_, i) => i);

// A book that readers can leaf through, with arrows, by pulling the edge of a page, or with a
// swipe. On a phone it shows one page at a time.
//
// spreads: what is in it. Two pages that belong together have an id, a title that stands below
//          the book, the colour of the cloth around them, and a left and a right page.
// startAt: the number of the spread that is open first
// onOpen: gets the number of the spread that is open. The one before and the one after it can
//         be seen while a page turns, so load their content too.
const TurningBook = ({ heading, spreads, startAt = 0, onOpen }) => {
  const single = useMediaQuery("(max-width: 760px)");
  const step = single ? 1 : 2;
  const pages = spreads.flatMap(({ id, title, color, left, right }) => [
    { key: `${id}-left`, title, color, content: left },
    { key: `${id}-right`, title, color, content: right },
  ]);
  const { open, turn, go, jumpTo, canGo, sheet, bookEvents, edgeEvents } = usePageTurn({
    count: pages.length,
    step,
    startAt: startAt * 2,
  });

  const spread = Math.floor(open / 2);
  const previousPage = useRef(open);
  useEffect(() => {
    if (open !== previousPage.current) playSound("page");
    previousPage.current = open;
  }, [open]);
  useEffect(() => {
    onOpen?.(spread);
  }, [onOpen, spread]);

  // Below a page that turns lies the left page from before it, and the right page from after it.
  const first = turn ? turn.low : open;
  const rightPage = pages[(turn ? first + step : first) + step - 1];

  return (
    <div className="turning">
      {heading && (
        <div className="page-head">
          <h2>{heading}</h2>
          {spreads.length > 1 && (
            <label className="course-index">
              Course index
              <svg viewBox="0 0 16 10" aria-hidden="true"><path d="m1 1 7 7 7-7" /></svg>
              <select value={spread} onChange={(event) => jumpTo(Number(event.target.value) * 2)}>
                {spreads.map(({ id, title }, index) => (
                  <option key={id} value={index}>{title}</option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      <div
        className="open-book still turning-book"
        style={{ "--cloth": pages[open].color }}
        {...bookEvents}
      >
        {!single && (
          <div className="leaf leaf-left" key={pages[first].key}>
            <div className="paper">{pages[first].content}</div>
          </div>
        )}
        <div className="leaf leaf-right" key={rightPage.key}>
          <div className="paper">{rightPage.content}</div>
        </div>

        {/* Every strip has both pages, and shows its own part of one of them. */}
        {turn && (
          <div className="turning-sheet" ref={sheet} style={{ "--strips": STRIPS }} aria-hidden="true" inert="">
            <div className="page-shadow page-shadow-left" />
            <div className="page-shadow page-shadow-right" />
            {strips.map((strip) => (
              <div key={strip} className="page-strip" style={{ "--strip": strip }}>
                <div className="paper page-front">{pages[first + step - 1].content}</div>
                <div className="paper page-back">{!single && pages[first + step].content}</div>
              </div>
            ))}
          </div>
        )}

        {!single && [-1, 1].filter(canGo).map((direction) => (
          <div
            key={direction}
            className={`page-edge page-edge-${direction === 1 ? "next" : "previous"}`}
            {...edgeEvents(direction)}
          />
        ))}
      </div>

      {pages.length > step && (
        <div className="turning-controls">
          <button type="button" disabled={!canGo(-1)} onClick={() => go(-1)} aria-label="Previous page">
            <svg viewBox="0 0 24 16" aria-hidden="true"><path d="M23 8H1m7-7L1 8l7 7" /></svg>
          </button>
          <p className="turning-title" aria-live="polite">
            {pages[open].title}
            {single && open % 2 === 1 && <span className="visually-hidden">, second page</span>}
          </p>
          <button type="button" disabled={!canGo(1)} onClick={() => go(1)} aria-label="Next page">
            <svg viewBox="0 0 24 16" aria-hidden="true"><path d="M1 8h22m-7-7 7 7-7 7" /></svg>
          </button>
        </div>
      )}
    </div>
  );
};

TurningBook.propTypes = {
  heading: PropTypes.string,
  spreads: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      title: PropTypes.string.isRequired,
      color: PropTypes.string.isRequired,
      left: PropTypes.node.isRequired,
      right: PropTypes.node.isRequired,
    })
  ).isRequired,
  startAt: PropTypes.number,
  onOpen: PropTypes.func,
};

export default TurningBook;
