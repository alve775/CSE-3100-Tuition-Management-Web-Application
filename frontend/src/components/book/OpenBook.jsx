import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import "./book.css";

// An open book with two pages. On a phone the pages stand below each other.
//
// color: the cloth it is bound in, a CSS colour
// cover: what is printed on the front. If you give it, the book starts closed
//        and opens once when the page loads.
const OpenBook = ({ left, right, color = "var(--green)", cover }) => {
  const [opening, setOpening] = useState(Boolean(cover));

  // When the book is open, take the "opening" class away. Otherwise the movement would
  // start again when the window gets wider or a tablet is turned.
  useEffect(() => {
    const timer = setTimeout(() => setOpening(false), 1700); // book.css takes 1.55 seconds
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className={opening ? "open-book opening" : "open-book"} style={{ "--cloth": color }}>
      <div className="leaf leaf-left">
        <div className="paper">{left}</div>
        {opening && (
          <div className="front-board" aria-hidden="true">
            {cover}
          </div>
        )}
      </div>
      <div className="leaf leaf-right">
        <div className="paper">{right}</div>
      </div>
    </div>
  );
};

OpenBook.propTypes = {
  left: PropTypes.node.isRequired,
  right: PropTypes.node.isRequired,
  color: PropTypes.string,
  cover: PropTypes.node,
};

export default OpenBook;
