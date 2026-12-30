import PropTypes from "prop-types";
import CoverPrint from "./CoverPrint.jsx";
import "./book.css";

// A closed book, seen from above. "course" needs a cloth, see CoursesContext.jsx.
//
// ribbon: how much of the course is done, from 0 to 1. The silk bookmark that hangs out
//         below the book gets longer with it. It only decorates, so say it in words too.
const BookCover = ({ course, titleAs, titleId, ribbon = 0 }) => (
  <div className="book-cover">
    <img src={course.cloth.cover} alt="" width="640" height="816" />
    {/* This box lies exactly on the cloth in the picture */}
    <div className="book-cover-cloth">
      <CoverPrint course={course} titleAs={titleAs} titleId={titleId} />
    </div>
    {ribbon > 0 && <div className="book-ribbon" style={{ "--done": ribbon }} />}
  </div>
);

BookCover.propTypes = {
  course: PropTypes.shape({
    cloth: PropTypes.shape({ cover: PropTypes.string.isRequired }).isRequired,
  }).isRequired,
  titleAs: PropTypes.string,
  titleId: PropTypes.string,
  ribbon: PropTypes.number,
};

export default BookCover;
