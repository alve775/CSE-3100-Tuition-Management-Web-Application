import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, getErrorMessage } from "../../api.js";
import CourseVolume from "../../components/book/CourseVolume.jsx";
import { useCourseVolumes } from "../../components/book/useCourseVolumes.js";
import { UserData } from "../../components/context/UserContext.jsx";
import { usePageTitle } from "../../usePageTitle.js";
import { count } from "./count.js";

const Teach = () => {
  const { user } = UserData();
  // For every course that this teacher may change { course: its id, lessons: 8, students: 12 },
  // or null until the server has sent them. The courses themselves are in CoursesContext.
  const [numbers, setNumbers] = useState(null);
  const { volumes, loading, error, loadCourses } = useCourseVolumes(numbers);
  const [numbersError, setNumbersError] = useState("");
  usePageTitle("Teach");

  const loadNumbers = useCallback(async () => {
    setNumbersError("");
    try {
      const { courses } = await api.get("/api/teach/courses");
      setNumbers(courses);
    } catch (error) {
      setNumbersError(getErrorMessage(error));
    }
  }, []);

  useEffect(() => {
    loadNumbers();
  }, [loadNumbers]);

  const tryAgain = () => {
    if (error) loadCourses();
    if (numbersError) loadNumbers();
  };

  // Pick what to show below the heading.
  let content;
  if (error || numbersError) {
    content = (
      <div role="alert">
        <p>Your courses could not be loaded. {error || numbersError}</p>
        <button type="button" className="btn" onClick={tryAgain}>
          Try again
        </button>
      </div>
    );
  } else if (loading || !numbers) {
    content = <p role="status">Loading your courses...</p>;
  } else if (volumes.length === 0) {
    content = <p>You have no courses yet.</p>;
  } else {
    content = (
      <div className="volumes">
        {volumes.map(({ course, entry }) => {
          const { lessons, students } = entry;
          return (
            <CourseVolume
              key={course._id}
              course={course}
              titleAs="h2"
              to={`/teach/${course._id}`}
              footer={
                <>
                  {/* An admin sees the courses of everybody. */}
                  {user.role === "admin" && (
                    <p className="volume-description">{course.createdBy}</p>
                  )}
                  <p className="volume-facts">
                    <span>{lessons ? count(lessons, "lesson") : "No lessons yet"}</span>{" "}
                    <span>{students ? count(students, "student") : "No students yet"}</span>
                  </p>
                </>
              }
            />
          );
        })}
      </div>
    );
  }

  return (
    <div className="container page">
      <div className="page-head">
        <h1>Teach</h1>
        <Link to="/teach/new" className="btn">Add a course</Link>
      </div>
      {content}
    </div>
  );
};

export default Teach;
