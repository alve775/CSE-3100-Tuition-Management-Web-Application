import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { clothFor } from "../../components/book/cloths.js";
import { CoursesData } from "../../components/context/CoursesContext.jsx";
import { usePageTitle } from "../../usePageTitle.js";
import CourseForm from "./CourseForm.jsx";
import CoursesNotReady from "./CoursesNotReady.jsx";

const NewCourse = () => {
  const { courses, loading, error } = CoursesData();
  const [added, setAdded] = useState(null);
  usePageTitle("Add a course");

  // On to its page, for the first lesson. "replace" puts it in the place of this form, so the
  // Back button leads to the list. If the teacher has already left, nothing of this happens.
  if (added) return <Navigate to={`/teach/${added._id}`} replace />;

  // Without the list we do not know the cloth of the new book.
  if (loading || error) return <CoursesNotReady />;

  return (
    <div className="container page">
      <Link to="/teach" className="back-link">Teach</Link>
      <h1>Add a course</h1>
      <CourseForm cloth={clothFor(courses.length)} onSaved={setAdded} />
    </div>
  );
};

export default NewCourse;
