import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import Message from "../../components/Message.jsx";
import { usePageTitle } from "../../usePageTitle.js";

// For someone who is logged in, but whose role may not open this page.
const WrongRole = ({ title }) => {
  usePageTitle(title);

  return (
    <Message title={title}>
      <p>Your account cannot open it. An admin can change your role.</p>
      <Link to="/courses" className="btn">Browse courses</Link>
    </Message>
  );
};

WrongRole.propTypes = {
  title: PropTypes.string.isRequired,
};

export default WrongRole;
