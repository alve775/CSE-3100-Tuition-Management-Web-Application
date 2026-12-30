import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import axios from "axios";
import { server } from "../../config.js";
import "./book.css";

// The table of contents of a course. "limit" shows only the first lessons.
const LessonList = ({ courseId, limit }) => {
  // null while we wait for the server
  const [lessons, setLessons] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    // If the reader opens another course before the reply is here, ignore the old reply.
    let ignore = false;
    setLessons(null);
    setFailed(false);

    axios
      .get(`${server}/api/course/${courseId}/lectures`)
      .then(({ data }) => {
        if (!data.lectures) throw new Error("The answer has no lesson list");
        if (!ignore) setLessons(data.lectures);
      })
      .catch(() => !ignore && setFailed(true));

    return () => {
      ignore = true;
    };
  }, [courseId]);

  if (failed) return <p role="alert">The lessons could not be loaded. Reload the page to try again.</p>;
  if (!lessons) return <p role="status">Loading lessons...</p>;
  if (lessons.length === 0) return <p>The lessons of this course are not listed yet.</p>;

  return (
    <ol className="lessons">
      {lessons.slice(0, limit).map((lesson) => (
        <li key={lesson._id}>{lesson.title}</li>
      ))}
    </ol>
  );
};

LessonList.propTypes = {
  courseId: PropTypes.string.isRequired,
  limit: PropTypes.number,
};

export default LessonList;
