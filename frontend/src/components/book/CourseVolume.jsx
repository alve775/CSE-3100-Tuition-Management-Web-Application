import { useId } from "react";
import PropTypes from "prop-types";
import { Link, useLocation } from "react-router-dom";
import { formatDuration, formatPrice } from "../../format.js";
import BookCover from "./BookCover.jsx";
import "./book.css";

// One course in a list: its book, a short description, how long it takes and the price.
const CourseVolume = ({ course, titleAs }) => {
  const id = useId();
  const { search } = useLocation();

  return (
    <article className="volume">
      <Link
        to={`/courses/${course._id}`}
        // The course page uses this to go back to the list with the same category.
        state={{ listSearch: search }}
        // Without this, a screen reader would read the whole description as the link's name.
        aria-labelledby={`${id}-title ${id}-facts`}
      >
        <BookCover course={course} titleAs={titleAs} titleId={`${id}-title`} />
        <p className="volume-description">{course.description}</p>
        <p className="volume-facts" id={`${id}-facts`}>
          <span>{formatDuration(course.duration)}</span>{" "}
          <span>{formatPrice(course.price)}</span>
        </p>
      </Link>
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
};

export default CourseVolume;
