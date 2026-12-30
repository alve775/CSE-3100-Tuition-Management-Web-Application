import { useEffect } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import CourseVolume from "../../components/book/CourseVolume.jsx";
import { goOnText, progressText } from "../../components/book/progress.js";
import { useCourseVolumes } from "../../components/book/useCourseVolumes.js";
import { MyCoursesData } from "../../components/context/MyCoursesContext.jsx";
import { usePageTitle } from "../../usePageTitle.js";
import "./myCourses.css";

// What stands below a book: how far the reader is, and the link to go on.
const Progress = ({ course, entry }) => {
  if (entry.lessons === 0) return <p>No lessons yet</p>;
  const name = goOnText(entry);

  return (
    <>
      <p>{progressText(entry.done.length, entry.lessons)}</p>
      <Link
        to={`/courses/${course._id}/lessons/${entry.next}`}
        // A list of links that are all called "Continue" helps nobody.
        aria-label={`${name}: ${course.title}`}
      >
        {name}
      </Link>
    </>
  );
};

Progress.propTypes = {
  course: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
  }).isRequired,
  entry: PropTypes.shape({
    lessons: PropTypes.number.isRequired,
    done: PropTypes.arrayOf(PropTypes.string).isRequired,
    next: PropTypes.string,
  }).isRequired,
};

const MyCourses = () => {
  const {
    entries,
    loading: entriesLoading,
    error: entriesError,
    refreshMyCourses,
  } = MyCoursesData();
  const { volumes, loading, error, loadCourses } = useCourseVolumes(entries);
  usePageTitle("My courses");

  // The teacher may have added lessons since the list was loaded. The old list stays on the
  // page until the new one is here.
  useEffect(() => {
    refreshMyCourses();
  }, [refreshMyCourses]);

  const tryAgain = () => {
    if (error) loadCourses();
    if (entriesError) refreshMyCourses();
  };

  // Pick what to show below the heading.
  let content;
  if (loading || entriesLoading) {
    content = <p role="status">Loading courses...</p>;
  } else if (error || entriesError) {
    content = (
      <div role="alert">
        <p>Your courses could not be loaded. {error || entriesError}</p>
        <button type="button" onClick={tryAgain} className="btn">
          Try again
        </button>
      </div>
    );
  } else if (volumes.length === 0) {
    content = (
      <>
        <p>You are not taking a course yet.</p>
        <Link to="/courses" className="btn">Browse courses</Link>
      </>
    );
  } else {
    content = (
      <div className="volumes">
        {volumes.map(({ course, entry }) => (
          <CourseVolume
            key={course._id}
            course={course}
            titleAs="h2"
            ribbon={entry.lessons && entry.done.length / entry.lessons}
            footer={<Progress course={course} entry={entry} />}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="container page my-courses">
      <h1>My courses</h1>
      {content}
    </div>
  );
};

export default MyCourses;
