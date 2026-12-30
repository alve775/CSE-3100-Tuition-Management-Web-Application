import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Link, useLocation } from "react-router-dom";
import { goOnText, progressText } from "../../components/book/progress.js";
import { MyCoursesData } from "../../components/context/MyCoursesContext.jsx";
import { UserData } from "../../components/context/UserContext.jsx";
import { canEdit } from "../../roles.js";

const ForVisitors = () => {
  const { pathname, search } = useLocation();

  return (
    <div className="course-actions">
      {/* "from" is where the login page sends them back to, see App.jsx */}
      <Link to="/login" state={{ from: pathname + search }} className="btn">
        Log in to take this course
      </Link>
      <p className="course-note">
        New here? <Link to="/register">Create account</Link>
      </p>
    </div>
  );
};

// What stands under the description: what this reader can do with the course.
const CourseActions = ({ course }) => {
  const { user, isAuth } = UserData();
  const { loading, entryFor, takeCourse } = MyCoursesData();
  const [busy, setBusy] = useState(false);
  const [tries, setTries] = useState(0);
  const mainAction = useRef(null);

  // The button turns off while we wait, and then it is gone or on again. Both times it has
  // lost the focus, so give it to what is there now.
  useEffect(() => {
    if (tries > 0) mainAction.current?.focus();
  }, [tries]);

  // Also waits for the login check. So the wrong button never shows, not even for a moment.
  if (loading) return null;
  if (!isAuth) return <ForVisitors />;

  const entry = entryFor(course._id);
  const isEditor = canEdit(user, course);
  // Owners can watch their own course anyway. An admin who does not own it may join it.
  const canTake = !entry && !(isEditor && course.owner === user._id);

  const take = async () => {
    setBusy(true);
    await takeCourse(course._id);
    setBusy(false);
    setTries((count) => count + 1);
  };

  // The sentence above the buttons
  let progress;
  if (entry?.lessons === 0) {
    progress = "You are taking this course. It has no lessons yet.";
  } else if (entry && entry.done.length === entry.lessons) {
    progress = "You finished this course";
  } else if (entry && entry.done.length > 0) {
    progress = progressText(entry.done.length, entry.lessons);
  }

  return (
    <div className="course-actions">
      {progress && (
        // Without a button to go on, the sentence itself can get the focus.
        <p ref={entry.next ? undefined : mainAction} tabIndex={entry.next ? undefined : -1}>
          {progress}
        </p>
      )}
      {canTake && (
        <button ref={mainAction} type="button" className="btn" disabled={busy} onClick={take}>
          {busy ? "Please wait..." : "Take this course"}
        </button>
      )}
      {entry?.next && (
        <Link ref={mainAction} to={`/courses/${course._id}/lessons/${entry.next}`} className="btn">
          {goOnText(entry)}
        </Link>
      )}
      {isEditor && (
        <Link to={`/teach/${course._id}`} className="btn btn-plain">Edit this course</Link>
      )}
    </div>
  );
};

CourseActions.propTypes = {
  course: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    owner: PropTypes.string, // older courses have none
  }).isRequired,
};

export default CourseActions;
