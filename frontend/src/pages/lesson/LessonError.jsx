import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { getErrorMessage } from "../../api.js";
import Message from "../../components/Message.jsx";

// Says why a lesson cannot be shown, and what to do about it.
// "error" is what axios threw. Without one, the lesson is not in this course.
const LessonError = ({ error, courseId, onTryAgain }) => {
  const status = error?.response?.status;

  if (status === 403) {
    return (
      <Message title={getErrorMessage(error)} role="alert">
        <Link to={`/courses/${courseId}`} className="btn">Open the course</Link>
      </Message>
    );
  }

  // 400 means that the id in the address does not even look like one.
  if (!error || status === 404 || status === 400) {
    return (
      <Message title="There is no such lesson" role="alert">
        <p>The teacher may have removed it.</p>
        <Link to={`/courses/${courseId}`} className="btn">Back to the course</Link>
      </Message>
    );
  }

  return (
    <Message title="This lesson could not be loaded" role="alert">
      <p>{getErrorMessage(error)}</p>
      <button type="button" onClick={onTryAgain} className="btn">
        Try again
      </button>
    </Message>
  );
};

LessonError.propTypes = {
  error: PropTypes.object,
  courseId: PropTypes.string.isRequired,
  onTryAgain: PropTypes.func.isRequired,
};

export default LessonError;
