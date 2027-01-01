import { useEffect, useId, useRef, useState } from "react";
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
  const [query, setQuery] = useState("");
  const [position, setPosition] = useState(0);
  const selected = useRef(null);
  const term = query.trim().normalize().toLowerCase();
  const matches = term ? courses.filter(({ title, category }) =>
    [title, category].some((field) => field.normalize().toLowerCase().includes(term))
  ) : [];
  const current = matches.length ? position % matches.length : 0;
  const match = matches[current];
  const { trackRef, canGoBack, canGoForward, goBack, goForward } =
    useShelfScroll(courses.map((course) => course._id).join(","));

  // Move only the shelf, keeping the search field under the reader's fingers.
  useEffect(() => {
    const book = selected.current;
    if (!book) return;
    const track = book.closest(".shelf-track");
    track.scrollTo?.({ left: book.offsetLeft + (book.offsetWidth - track.clientWidth) / 2 });
  }, [match?._id]);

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
                ref={course === match ? selected : null}
                className={course === match ? "spine found" : "spine"}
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

      {owner && courses.length > 0 && (
        <div className="shelf-search" role="search">
          <input type="search" aria-label="Search your shelf" aria-controls={id} placeholder="Find a book or subject"
            value={query} onChange={(event) => { setQuery(event.target.value); setPosition(0); }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) selected.current?.click();
              if (event.key === "Escape") setQuery("");
            }} />
          {matches.length > 1 && (
            <button type="button" onClick={() => setPosition((n) => n + 1)}>Next match</button>
          )}
          <span aria-live="polite">
            {term && (match
              ? <Link to={`/courses/${match._id}`}>{current + 1} of {matches.length} · {match.title}</Link>
              : "No matching books")}
          </span>
        </div>
      )}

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
