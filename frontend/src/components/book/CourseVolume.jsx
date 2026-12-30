import { useId } from "react";
import PropTypes from "prop-types";
import { Link, useLocation } from "react-router-dom";
import { formatDuration, formatPrice } from "../../format.js";
import BookCover from "./BookCover.jsx";
import "./book.css";

// One course in a list: its book, a short description, how long it takes and the price.
//
// to: where the book leads, if not to the page of the course
// footer: stands below the book instead of the description, the length and the price.
//         It is not part of the link, so it can have links and buttons of its own.
// ribbon: see BookCover.jsx
const CourseVolume = ({ course, titleAs, to = `/courses/${course._id}`, footer, ribbon }) => {
  const id = useId();
  const { search } = useLocation();

  return (
    <article className="volume">
      <Link
        to={to}
        // The course page uses this to go back to the list with the same category.
        state={{ listSearch: search }}
        // Without this, a screen reader would read the whole description as the link's name.
        aria-labelledby={footer ? `${id}-title` : `${id}-title ${id}-facts`}
      >
        <BookCover course={course} titleAs={titleAs} titleId={`${id}-title`} ribbon={ribbon} />
        {!footer && (
          <>
            <p className="volume-description">{course.description}</p>
            <p className="volume-facts" id={`${id}-facts`}>
              <span>{formatDuration(course.duration)}</span>{" "}
              <span>{formatPrice(course.price)}</span>
            </p>
          </>
        )}
      </Link>
      {footer && <div className="volume-footer">{footer}</div>}
    </article>
  );
};

CourseVolume.propTypes = {
  course: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
    description: PropTypes.string.isRequired,
    category: PropTypes.string.isRequired,
    duration: PropTypes.number.isRequired,
    price: PropTypes.number.isRequired,
    cloth: PropTypes.object.isRequired,
  }).isRequired,
  titleAs: PropTypes.string,
  to: PropTypes.string,
  footer: PropTypes.node,
  ribbon: PropTypes.number,
};

export default CourseVolume;
