import { useState } from "react";
import PropTypes from "prop-types";
import { Link, useLocation, useParams } from "react-router-dom";
import Message from "../../components/Message.jsx";
import CoverPrint from "../../components/book/CoverPrint.jsx";
import LessonList from "../../components/book/LessonList.jsx";
import OpenBook from "../../components/book/OpenBook.jsx";
import { useLessons } from "../../components/book/useLessons.js";
import { CoursesData } from "../../components/context/CoursesContext.jsx";
import { MyCoursesData } from "../../components/context/MyCoursesContext.jsx";
import { UserData } from "../../components/context/UserContext.jsx";
import { server } from "../../config.js";
import { formatDuration, formatPrice } from "../../format.js";
import { canEdit } from "../../roles.js";
import { usePageTitle } from "../../usePageTitle.js";
import CourseActions from "./CourseActions.jsx";
import "./course.css";

// The uploaded picture of a course. If it cannot be loaded, for example because the
// file was deleted, the page looks as if there never was one.
const Plate = ({ image }) => {
  const [failed, setFailed] = useState(false);
  if (failed) return null;

  return (
    <img
      className="plate"
      src={`${server}/${image}`}
      alt=""
      width="1200"
      height="800"
      onError={() => setFailed(true)}
    />
  );
};

Plate.propTypes = {
  image: PropTypes.string.isRequired,
};

const Course = () => {
  const { id } = useParams();
  const { state } = useLocation();
  const { courses, loading, error, loadCourses } = CoursesData();
  const { user } = UserData();
  const { entryFor } = MyCoursesData();
  const course = courses.find((course) => course._id === id);
  const { lessons, failed } = useLessons(course?._id);
  usePageTitle(course ? course.title : "Course");

  if (loading) {
    return <p className="page-message" role="status">Loading course...</p>;
  }

  if (error) {
    return (
      <Message title="This course could not be loaded" role="alert">
        <p>{error}</p>
        <button type="button" onClick={loadCourses} className="btn">
          Try again
        </button>
      </Message>
    );
  }

  if (!course) {
    return (
      <Message title="There is no such course">
        <p>The address may be wrong, or the course was removed.</p>
        <Link to="/courses" className="btn">Browse courses</Link>
      </Message>
    );
  }

  const entry = entryFor(course._id);
  const mayWatch = Boolean(entry) || canEdit(user, course);

  return (
    <div className="container course-page">
      <Link to={`/courses${state?.listSearch ?? ""}`} className="back-link">All courses</Link>
      {/* The key makes a new book for every course, so each one opens. */}
      <OpenBook
        key={course._id}
        color={course.cloth.color}
        cover={<CoverPrint course={course} titleAs="span" />}
        left={
          <>
            <h1 className={course.title.length > 40 ? "long-title" : undefined}>{course.title}</h1>
            {/* Above the description, because that can be several screens long */}
            <dl>
              <div>
                <dt>Teacher</dt>
                <dd>{course.createdBy}</dd>
              </div>
              <div>
                <dt>Length</dt>
                <dd>{formatDuration(course.duration)}</dd>
              </div>
              <div>
                <dt>Price</dt>
                <dd>
                  {formatPrice(course.price)}
                  {course.price > 0 && <p className="course-note">No payment is taken on this site.</p>}
                </dd>
              </div>
            </dl>
            <p className="course-description">{course.description}</p>
            <CourseActions course={course} />
            {mayWatch && <nav className="study-links" aria-label="Course tools">
              <Link to={`/courses/${id}/work`}>Quizzes and assignments</Link>
              {canEdit(user, course) && <Link to={`/teach/${id}/analytics`}>Analytics</Link>}
              {entry?.lessons > 0 && entry.done.length === entry.lessons &&
                <Link to="/passport">View certificate</Link>}
            </nav>}
          </>
        }
        right={
          <>
            <h2>Contents</h2>
            <LessonList
              lessons={lessons}
              failed={failed}
              courseId={mayWatch ? course._id : undefined}
              done={entry?.done}
            />
            {course.image && <Plate image={course.image} />}
          </>
        }
      />
    </div>
  );
};

export default Course;
