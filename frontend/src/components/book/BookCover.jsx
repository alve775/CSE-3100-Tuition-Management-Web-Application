import PropTypes from "prop-types";
import CoverPrint from "./CoverPrint.jsx";
import "./book.css";

// A closed book, seen from above. "course" needs a cloth, see CoursesContext.jsx.
const BookCover = ({ course, titleAs, titleId }) => (
  <div className="book-cover">
    <img src={course.cloth.cover} alt="" width="640" height="816" />
    {/* This box lies exactly on the cloth in the picture */}
    <div className="book-cover-cloth">
      <CoverPrint course={course} titleAs={titleAs} titleId={titleId} />
    </div>
  </div>
);

BookCover.propTypes = {
  course: PropTypes.shape({
    cloth: PropTypes.shape({ cover: PropTypes.string.isRequired }).isRequired,
  }).isRequired,
  titleAs: PropTypes.string,
  titleId: PropTypes.string,
};

export default BookCover;
