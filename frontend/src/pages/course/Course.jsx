import { useState } from "react";
import PropTypes from "prop-types";
import { Link, useLocation, useParams } from "react-router-dom";
import CoverPrint from "../../components/book/CoverPrint.jsx";
import LessonList from "../../components/book/LessonList.jsx";
import OpenBook from "../../components/book/OpenBook.jsx";
import { CoursesData } from "../../components/context/CoursesContext.jsx";
import { UserData } from "../../components/context/UserContext.jsx";
import { server } from "../../config.js";
import { formatDuration, formatPrice } from "../../format.js";
import { usePageTitle } from "../../usePageTitle.js";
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
  const { isAuth, loading: userLoading } = UserData();
  const course = courses.find((course) => course._id === id);
  usePageTitle(course ? course.title : "Course");

  if (loading) {
    return <p className="page-message" role="status">Loading course...</p>;
  }

  if (error) {
    return (
      <div className="container course-message" role="alert">
        <h1>This course could not be loaded</h1>
        <p>{error}</p>
        <button type="button" onClick={loadCourses} className="btn">
          Try again
        </button>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="container course-message">
        <h1>There is no such course</h1>
        <p>The address may be wrong, or the course was removed.</p>
        <Link to="/courses" className="btn">Browse courses</Link>
      </div>
    );
  }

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
                <dd>{formatPrice(course.price)}</dd>
              </div>
            </dl>
            <p className="course-description">{course.description}</p>
            {/* Enrolling does not exist yet, so there is no button for a logged-in reader. */}
            {!userLoading && !isAuth && (
              <Link to="/register" className="btn">Create account</Link>
            )}
          </>
        }
        right={
          <>
            <h2>Contents</h2>
            <LessonList courseId={course._id} />
            {course.image && <Plate image={course.image} />}
          </>
        }
      />
    </div>
  );
};

export default Course;
