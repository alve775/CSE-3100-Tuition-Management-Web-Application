import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { formatVideoLength } from "../../format.js";
import Tick from "./Tick.jsx";
import "./book.css";

// The table of contents of a course. "lessons" and "failed" come from useLessons.js.
// Where a book has page numbers, this has the lengths of the videos.
//
// limit: shows only the first lessons, and below them how many more there are
// courseId: makes every title a link to its lesson, for people who may watch them
// done: ids of the finished lessons, which get a tick
// current: id of the lesson that is open now
const LessonList = ({ lessons, failed, limit, courseId, done = [], current }) => {
  if (failed) return <p role="alert">The lessons could not be loaded. Reload the page to try again.</p>;
  if (!lessons) return <p role="status">Loading lessons...</p>;
  if (lessons.length === 0) return <p>The lessons of this course are not listed yet.</p>;

  const listed = lessons.slice(0, limit);
  const rest = lessons.length - listed.length;

  return (
    <>
      <ol className="lessons">
        {listed.map(({ _id, title, duration }) => {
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
                <span className="lesson-title" aria-current="page">{text}</span>
              ) : courseId ? (
                <Link className="lesson-title" to={`/courses/${courseId}/lessons/${_id}`}>{text}</Link>
              ) : (
                <span className="lesson-title">{text}</span>
              )}
              {duration != null && <span className="lesson-length">{formatVideoLength(duration)}</span>}
            </li>
          );
        })}
      </ol>
      {rest > 0 && <p className="lessons-rest">{rest === 1 ? "1 more lesson" : `${rest} more lessons`}</p>}
    </>
  );
};

LessonList.propTypes = {
  // null while they are loading
  lessons: PropTypes.arrayOf(
    PropTypes.shape({
      _id: PropTypes.string.isRequired,
      title: PropTypes.string.isRequired,
      duration: PropTypes.number, // in seconds, or null if the server could not read it
    })
  ),
  failed: PropTypes.bool,
  limit: PropTypes.number,
  courseId: PropTypes.string,
  done: PropTypes.arrayOf(PropTypes.string),
  current: PropTypes.string,
};

export default LessonList;
