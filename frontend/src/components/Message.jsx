import PropTypes from "prop-types";
import "./message.css";

// A page that only says something, for example "There is no such course".
// "children" is the text in a <p>, and then a link or a button with what to do next.
// With role="alert", a screen reader reads it out at once. Use that for errors.
const Message = ({ title, children, role }) => (
  <div className="container message" role={role}>
    <h1>{title}</h1>
    {children}
  </div>
);

Message.propTypes = {
  title: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
  role: PropTypes.string,
};

export default Message;
