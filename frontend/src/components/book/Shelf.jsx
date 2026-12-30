import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import shelf from "../../assets/books/shelf.webp";
import BookSymbol from "./BookSymbol.jsx";
import { fitSpineTitle } from "./fitTitle.js";
import { slots } from "./shelfSlots.js";
import { symbolFor } from "./symbols.js";
import "./book.css";

// A row of books. The picture has blank spines, and the titles are drawn on top of it.
// Books without a course simply stay blank.
//
// It is hidden from screen readers and the Tab key. For them, the "Browse courses" link next
// to the shelf leads to the same courses as a normal list.
const Shelf = ({ courses }) => (
  <div className="shelf" aria-hidden="true">
    <img src={shelf} alt="" width="2240" height="1260" />
    <svg viewBox="0 0 1600 900">
      {courses.slice(0, slots.length).map((course, index) => {
        const slot = slots[index];
        const title = fitSpineTitle(course.title, slot);

        return (
          <Link key={course._id} to={`/courses/${course._id}`} tabIndex={-1}>
            <g transform={`matrix(${slot.matrix})`}>
              <rect width={slot.width} height={slot.height} fill="transparent" />
              <text
                transform={`translate(${slot.width / 2} ${slot.height * 0.095}) rotate(90)`}
                fontSize={title.size}
                dominantBaseline="central"
              >
                {title.text}
              </text>
              <g transform={`translate(${slot.width / 2} ${slot.height * 0.835}) scale(${Math.min(slot.width * 0.24, 20)})`}>
                <BookSymbol name={symbolFor(course)} lineWidth={0.055} />
              </g>
            </g>
          </Link>
        );
      })}
    </svg>
  </div>
);

Shelf.propTypes = {
  courses: PropTypes.arrayOf(
    PropTypes.shape({
      _id: PropTypes.string.isRequired,
      title: PropTypes.string.isRequired,
      category: PropTypes.string.isRequired,
    })
  ).isRequired,
};

export default Shelf;
