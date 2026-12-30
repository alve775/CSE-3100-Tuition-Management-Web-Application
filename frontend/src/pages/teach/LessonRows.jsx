import PropTypes from "prop-types";
import { Link } from "react-router-dom";

// The lessons of a course, each with its two buttons. "lessons" and "failed" come from
// useLessons.js. "disabled" turns the buttons off while a lesson is being saved.
const LessonRows = ({ courseId, lessons, failed, disabled, onTryAgain, onEdit, onDelete }) => {
  if (failed) {
    return (
      <div role="alert" className="lesson-message">
        <p>The lessons could not be loaded.</p>
        <button type="button" className="btn" onClick={onTryAgain}>
          Try again
        </button>
      </div>
    );
  }
  if (!lessons) return <p role="status" className="lesson-message">Loading lessons...</p>;
  if (lessons.length === 0) {
    return <p className="lesson-message">Use the form to add the first lesson of this course.</p>;
  }

  return (
    <ol className="lesson-rows" aria-label="Lessons">
      {lessons.map((lesson) => (
        <li key={lesson._id}>
          <Link to={`/courses/${courseId}/lessons/${lesson._id}`}>{lesson.title}</Link>
          {/* CourseLessons.jsx finds these buttons by their id, to give them the focus. */}
          <div className="lesson-buttons">
            <button
              type="button"
              id={`edit-${lesson._id}`}
              aria-label={`Edit lesson: ${lesson.title}`}
              disabled={disabled}
              onClick={() => onEdit(lesson)}
            >
              Edit
            </button>
            <button
              type="button"
              id={`delete-${lesson._id}`}
              aria-label={`Delete lesson: ${lesson.title}`}
              disabled={disabled}
              onClick={() => onDelete(lesson)}
            >
              Delete
            </button>
          </div>
        </li>
      ))}
    </ol>
  );
};

LessonRows.propTypes = {
  courseId: PropTypes.string.isRequired,
  // null while they are loading
  lessons: PropTypes.arrayOf(
    PropTypes.shape({
      _id: PropTypes.string.isRequired,
      title: PropTypes.string.isRequired,
    })
  ),
  failed: PropTypes.bool.isRequired,
  disabled: PropTypes.bool.isRequired,
  onTryAgain: PropTypes.func.isRequired,
  onEdit: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
};

export default LessonRows;
