import PropTypes from "prop-types";
import BookSymbol from "./BookSymbol.jsx";
import { coverTitleSize } from "./fitTitle.js";
import { symbolFor } from "./symbols.js";
import "./book.css";

// The gold print on a cover: the symbol and the title. It fills the box it is in.
const CoverPrint = ({ course, titleAs: Title = "h3", titleId }) => (
  <div className="cover-print">
    <svg viewBox="-1 -1 2 2" aria-hidden="true">
      <BookSymbol name={symbolFor(course)} lineWidth={0.02} />
    </svg>
    <Title id={titleId} style={{ fontSize: `${coverTitleSize(course.title)}cqw` }}>
      {course.title}
    </Title>
  </div>
);

CoverPrint.propTypes = {
  course: PropTypes.shape({
    title: PropTypes.string.isRequired,
    category: PropTypes.string.isRequired,
  }).isRequired,
  // Which heading the title is on this page, or "span" when it only decorates.
  titleAs: PropTypes.oneOf(["h2", "h3", "span"]),
  titleId: PropTypes.string,
};

export default CoverPrint;
