import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import Tick from "./Tick.jsx";
import "./book.css";

// The table of contents of a course. "lessons" and "failed" come from useLessons.js.
//
// limit: shows only the first lessons
// courseId: makes every title a link to its lesson, for people who may watch them
// done: ids of the finished lessons, which get a tick
// current: id of the lesson that is open now
const LessonList = ({ lessons, failed, limit, courseId, done = [], current }) => {
  if (failed) return <p role="alert">The lessons could not be loaded. Reload the page to try again.</p>;
  if (!lessons) return <p role="status">Loading lessons...</p>;
  if (lessons.length === 0) return <p>The lessons of this course are not listed yet.</p>;

  return (
    <ol className="lessons">
      {lessons.slice(0, limit).map(({ _id, title }) => {
        const isDone = done.includes(_id);
        // Inside the link, so that people who jump from link to link hear it too
        const text = (
          <>
            {title}
            {isDone && <span className="visually-hidden">, done</span>}
          </>
        );

        return (
          <li key={_id}>
            {isDone && <Tick />}
            {_id === current ? (
              <span aria-current="page">{text}</span>
            ) : courseId ? (
              <Link to={`/courses/${courseId}/lessons/${_id}`}>{text}</Link>
            ) : (
              text
            )}
          </li>
        );
      })}
    </ol>
  );
};

LessonList.propTypes = {
  // null while they are loading
  lessons: PropTypes.arrayOf(
    PropTypes.shape({
      _id: PropTypes.string.isRequired,
      title: PropTypes.string.isRequired,
    })
  ),
  failed: PropTypes.bool,
  limit: PropTypes.number,
  courseId: PropTypes.string,
  done: PropTypes.arrayOf(PropTypes.string),
  current: PropTypes.string,
};

export default LessonList;
