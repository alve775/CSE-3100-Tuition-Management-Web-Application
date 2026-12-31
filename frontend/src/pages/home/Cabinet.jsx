import { useEffect, useId, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import cabinet2 from "../../assets/books/cabinet-2.webp";
import cabinet3 from "../../assets/books/cabinet-3.webp";
import cabinet6 from "../../assets/books/cabinet-6.webp";
import { hasTallLetters } from "../../components/book/fitTitle.js";
import { formatDuration, formatPrice } from "../../format.js";
import { useMediaQuery } from "../../useMediaQuery.js";
import "./cabinet.css";

// The closed cabinet, by the number of drawers in a row. The pictures have two rows.
const pictures = { 2: cabinet2, 3: cabinet3, 6: cabinet6 };

const MOST_CARDS = 8;
const CARDS_INSIDE = 11; // blank ones in the open drawer, only to look at

const classes = (...names) => names.filter(Boolean).join(" ");

const IndexCard = ({ course }) => {
  const { _id, title, createdBy, duration, price } = course;
  return (
    <li className="index-card">
      <h3 className={classes(title.length > 22 && "long-title", hasTallLetters(title) && "tall-letters")}>
        {/* The link covers the whole card, see cabinet.css */}
        <Link to={`/courses/${_id}`}>{title}</Link>
      </h3>
      <p>{createdBy}</p>
      <p className="index-card-facts">
        <span>{formatDuration(duration)}</span> <span>{formatPrice(price)}</span>
      </p>
      <p className="index-card-open" aria-hidden="true">Open this course</p>
    </li>
  );
};

const courseType = PropTypes.shape({
  _id: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  category: PropTypes.string.isRequired,
  createdBy: PropTypes.string.isRequired,
  duration: PropTypes.number,
  price: PropTypes.number,
});

IndexCard.propTypes = { course: courseType.isRequired };

// A card cabinet like in an old library. Every subject has a drawer, and an open drawer has its
// courses on cards. They stand on top of the cabinet.
const Cabinet = ({ courses }) => {
  const id = useId();
  const isPhone = useMediaQuery("(max-width: 600px)");
  const isTablet = useMediaQuery("(max-width: 960px)");
  const lessMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const columns = isPhone ? 2 : isTablet ? 3 : 6;

  const subjects = [...new Set(courses.map(({ category }) => category))];
  const rows = Math.max(2, Math.ceil(subjects.length / columns));

  // undefined until somebody touches a drawer, and null when they have closed the last one
  const [chosen, setChosen] = useState();
  const open = chosen === undefined ? subjects[0] : chosen;
  const [closing, setClosing] = useState(null);
  const cards = useRef(null);

  // With many subjects, the lowest drawers are far below the cards.
  useEffect(() => {
    if (chosen) cards.current?.scrollIntoView({ block: "nearest", behavior: lessMotion ? "auto" : "smooth" });
    // Not again when only the setting for movement changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen]);

  const pull = (subject) => {
    setClosing(lessMotion ? null : open); // stays filled until it is closed
    setChosen(subject === open ? null : subject);
  };

  const drawerOf = (subject, i) => {
    const column = i % columns;
    const isOpen = subject === open;
    const inSubject = isOpen ? courses.filter(({ category }) => category === subject) : [];
    const shown = inSubject.slice(0, MOST_CARDS);
    const hasMore = inSubject.length > shown.length;

    return (
      <li
        key={subject}
        className={classes("drawer", isOpen && "open", (isOpen || subject === closing) && "in-front")}
        style={{ "--column": column, "--row": Math.floor(i / columns) }}
      >
        <div className="drawer-hole" />
        <div
          className="drawer-box"
          onTransitionEnd={({ target, currentTarget }) => {
            if (target === currentTarget && subject === closing) setClosing(null);
          }}
        >
          {(isOpen || subject === closing) && (
            <div className="drawer-inside" aria-hidden="true">
              {/* We look from the middle, so we see the side that is closer to it. */}
              <div className={column < (columns - 1) / 2 ? "drawer-side right" : "drawer-side left"} />
              {Array.from({ length: CARDS_INSIDE }, (_, back) => (
                <div key={back} className="drawer-card" style={{ "--back": CARDS_INSIDE - 1 - back }} />
              ))}
            </div>
          )}
          <button
            type="button"
            className="drawer-front"
            aria-expanded={isOpen}
            aria-controls={isOpen ? id : undefined}
            title={subject}
            onClick={() => pull(subject)}
          >
            <span
              className={classes("drawer-label", subject.length > 22 && "long-name", hasTallLetters(subject) && "tall-letters")}
              style={{ "--longest-word": Math.max(...subject.split(/\s+/).map((word) => word.length)) }}
            >
              <span>{subject}</span>
            </span>
          </button>
        </div>

        {isOpen && (
          <ul
            ref={cards}
            id={id}
            // At the start they are there already. Later they come up when a drawer opens.
            className={classes("index-cards", chosen && "rising")}
            style={{ "--count": shown.length + hasMore }}
            aria-label={subject}
          >
            {shown.map((course) => <IndexCard key={course._id} course={course} />)}
            {hasMore && (
              <li className="index-card index-card-more">
                <Link to={`/courses?category=${encodeURIComponent(subject)}`}>
                  All {inSubject.length} courses
                </Link>
              </li>
            )}
          </ul>
        )}
      </li>
    );
  };

  return (
    <section className="container cabinet-section">
      <div className="page-head">
        <h2>Look it up</h2>
        <p>One drawer for every subject. Pull one open to see its courses.</p>
      </div>
      <div
        className="cabinet-place"
        style={{ "--columns": columns, "--rows": rows, "--picture": `url("${pictures[columns]}")` }}
      >
        <div className="cabinet">
          {Array.from({ length: rows - 2 }, (_, i) => (
            <div key={i} className="cabinet-row" style={{ "--row": i + 2 }} />
          ))}
          <ul className="drawers">{subjects.map(drawerOf)}</ul>
        </div>
      </div>
    </section>
  );
};

Cabinet.propTypes = {
  courses: PropTypes.arrayOf(courseType).isRequired,
};

export default Cabinet;
