import { useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import Message from "../../components/Message.jsx";
import { CoursesData } from "../../components/context/CoursesContext.jsx";
import { UserData } from "../../components/context/UserContext.jsx";
import { canEdit } from "../../roles.js";
import { usePageTitle } from "../../usePageTitle.js";
import CourseForm from "./CourseForm.jsx";
import CourseLessons from "./CourseLessons.jsx";
import CoursesNotReady from "./CoursesNotReady.jsx";
import DeleteCourse from "./DeleteCourse.jsx";
import "./editCourse.css";

const EditCourse = () => {
  const { id } = useParams();
  const { user } = UserData();
  const { courses, loading, error } = CoursesData();
  const [deleted, setDeleted] = useState(false);
  const course = courses.find(({ _id }) => _id === id);
  const isAllowed = course && canEdit(user, course);
  usePageTitle(isAllowed ? `Edit ${course.title}` : "Edit course");

  // First, because the course is still in the list for a moment. "replace" keeps the Back
  // button from leading to a course that is gone.
  if (deleted) return <Navigate to="/teach" replace />;

  if (loading || error) return <CoursesNotReady />;

  if (!course) {
    return (
      <Message title="There is no such course">
        <p>The address may be wrong, or the course was deleted.</p>
        <Link to="/teach" className="btn">Teach</Link>
      </Message>
    );
  }

  if (!isAllowed) {
    return (
      <Message title="This is not your course">
        <p>Only the teacher who added it can change it, or an admin.</p>
        <Link to="/teach" className="btn">Teach</Link>
      </Message>
    );
  }

  return (
    // The key makes new forms for every course, so nothing typed for one ends up in another.
    <div key={id} className="container page edit-course">
      <nav className="study-links" aria-label="Teacher tools">
        <Link to="/teach" className="back-link">Teach</Link>
        <Link to={`/courses/${id}/work`}>Quizzes and assignments</Link>
        <Link to={`/teach/${id}/analytics`}>Analytics</Link>
        <Link to="/classes">Manage classes</Link>
      </nav>
      <CourseLessons course={course} />
      <section>
        <h2>Details</h2>
        <CourseForm course={course} cloth={course.cloth} />
      </section>
      <DeleteCourse course={course} onDeleted={() => setDeleted(true)} />
    </div>
  );
};

export default EditCourse;
