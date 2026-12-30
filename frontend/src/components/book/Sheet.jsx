import PropTypes from "prop-types";
import "./book.css";

// One page of paper in the same cloth frame as OpenBook, for forms and registers.
//
// color: the cloth around it, a CSS colour
const Sheet = ({ color = "var(--green)", children }) => (
  <div className="sheet" style={{ "--cloth": color }}>
    <div className="paper">{children}</div>
  </div>
);

Sheet.propTypes = {
  color: PropTypes.string,
  children: PropTypes.node.isRequired,
};

export default Sheet;
