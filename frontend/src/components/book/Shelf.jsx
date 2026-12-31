import { useId } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import BookSymbol from "./BookSymbol.jsx";
import Curtains from "./Curtains.jsx";
import { fitSpineTitle } from "./fitTitle.js";
import { symbolFor } from "./symbols.js";
import { useShelfScroll } from "./useShelfScroll.js";
import "./shelf.css";

// The proportions of the cloth bindings repeat, but there is no limit on books.
const bindings = [
  [86, 454], [100, 524], [84, 480], [112, 544],
  [78, 460], [92, 510], [82, 476], [100, 532],
];

// A shelf without an owner belongs to a visitor. Its curtains are closed and it has no books.
const Shelf = ({ courses, owner, loading = false }) => {
  const id = useId();
  const { trackRef, canGoBack, canGoForward, goBack, goForward } =
    useShelfScroll(courses.map((course) => course._id).join(","));

  return (
    <div className={loading || courses.length > 0 ? "shelf" : "shelf shelf-empty"}>
      <div className="shelf-board" aria-hidden="true" />
      <div
        className="shelf-track"
        ref={trackRef}
        id={id}
        role="region"
        aria-label="Bookshelf"
      >
        <div className="shelf-row">
          {courses.map((course, index) => {
            const [width, height] = bindings[index % bindings.length];
            const title = fitSpineTitle(course.title, { width, height });
            return (
              <Link
                key={course._id}
                to={`/courses/${course._id}`}
                className="spine"
                style={{
                  "--cloth": course.cloth.color,
                  "--width": width,
                  "--height": height,
                  "--type-size": title.size,
                }}
                aria-label={course.title}
                title={course.title}
              >
                {index > 0 && <span className="spine-side" aria-hidden="true" />}
                <span className="spine-title">{title.text}</span>
                <svg viewBox="-1 -1 2 2" aria-hidden="true">
                  <BookSymbol name={symbolFor(course)} lineWidth={0.06} />
                </svg>
              </Link>
            );
          })}
        </div>
      </div>

      <Curtains owner={owner} ready={!loading} />

      {(canGoBack || canGoForward) && (
        <div className="shelf-controls">
          <button type="button" disabled={!canGoBack} onClick={goBack} aria-controls={id} aria-label="Previous books">
            <svg viewBox="0 0 24 16" aria-hidden="true"><path d="M23 8H1m7-7L1 8l7 7" /></svg>
          </button>
          <button type="button" disabled={!canGoForward} onClick={goForward} aria-controls={id} aria-label="Next books">
            <svg viewBox="0 0 24 16" aria-hidden="true"><path d="M1 8h22m-7-7 7 7-7 7" /></svg>
          </button>
        </div>
      )}
    </div>
  );
};

Shelf.propTypes = {
  courses: PropTypes.arrayOf(
    PropTypes.shape({
      _id: PropTypes.string.isRequired,
      title: PropTypes.string.isRequired,
      category: PropTypes.string.isRequired,
      cloth: PropTypes.shape({ color: PropTypes.string.isRequired }).isRequired,
    })
  ).isRequired,
  owner: PropTypes.string,
  loading: PropTypes.bool,
};

export default Shelf;
