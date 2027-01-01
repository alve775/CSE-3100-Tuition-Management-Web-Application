import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import Tick from "../../components/book/Tick.jsx";

// The line below the title: the box to tick off this lesson, and where to go on.
//
// lessons: all lessons of the course, or null if they could not be loaded
// done: ids of the finished ones, or undefined for somebody who only edits the course
// onTick: gets the new value of the box
const LessonSteps = ({ courseId, lessonId, lessons, done, onTick }) => {
  const addressOf = ({ _id }) => `/courses/${courseId}/lessons/${_id}`;
  const index = lessons?.findIndex(({ _id }) => _id === lessonId) ?? -1;
  const isDone = Boolean(done?.includes(lessonId));

  let sentence;
  let link;
  let courseFinished = false;
  if (index === -1) {
    // We do not know what comes next, because the contents are missing.
  } else if (index < lessons.length - 1) {
    link = <Link to={addressOf(lessons[index + 1])} className="btn">Next lesson</Link>;
  } else if (done) {
    const open = lessons.filter(({ _id }) => !done.includes(_id));
    const [firstOpen] = open;

    if (!firstOpen) {
      courseFinished = true;
      sentence = "You finished this course";
      link = (
        <span className="lesson-complete-links">
          <Link to="/passport" className="btn">Learning passport</Link>
          <Link to="/my-courses">My courses</Link>
        </span>
      );
    } else if (firstOpen._id === lessonId) {
      // Only this one is left, and the box to tick it off is right here.
      sentence = "This is the last lesson.";
    } else {
      sentence = `This is the last lesson. ${
        open.length === 1 ? "1 lesson is" : `${open.length} lessons are`
      } not done yet.`;
      link = (
        <Link to={addressOf(firstOpen)} className="btn">
          Go to lesson {lessons.indexOf(firstOpen) + 1}
        </Link>
      );
    }
  }

  // Somebody who only edits the course sees nothing here on the last lesson.
  if (!done && !link) return null;

  return (
    <div className="lesson-steps">
      {done && (
        <>
          <label>
            <input type="checkbox" checked={isDone} onChange={(event) => onTick(event.target.checked)} />
            {isDone && <Tick />}
            Done
          </label>
          {/* Also there when it is empty: a screen reader only reads out changes inside of it. */}
          <p role="status">{sentence}</p>
        </>
      )}
      {done && isDone && !courseFinished && (
        <Link to="/passport" className="lesson-passport-link">Learning passport</Link>
      )}
      {link}
    </div>
  );
};

LessonSteps.propTypes = {
  courseId: PropTypes.string.isRequired,
  lessonId: PropTypes.string.isRequired,
  lessons: PropTypes.arrayOf(PropTypes.shape({ _id: PropTypes.string.isRequired })),
  done: PropTypes.arrayOf(PropTypes.string),
  onTick: PropTypes.func.isRequired,
};

export default LessonSteps;
