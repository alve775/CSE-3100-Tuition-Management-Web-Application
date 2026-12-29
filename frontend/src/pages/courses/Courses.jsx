import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { server } from "../../config.js";
import CourseCard from "./CourseCard.jsx";
import "./courses.css";

const Courses = () => {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // useCallback keeps this the same function on every render,
  // so the effect below runs once and not after each render.
  const fetchCourses = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await axios.get(`${server}/api/course/all`);
      if (!data.courses) throw new Error("The answer has no course list");
      setCourses(data.courses);
    } catch (error) {
      // There is no response when the server is not running.
      setError(error.response?.data?.message || "Please check your connection.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  // Pick what to show below the heading.
  let content;
  if (loading) {
    content = <p role="status">Loading courses...</p>;
  } else if (error) {
    content = (
      <div role="alert">
        <p>Could not load the courses. {error}</p>
        <button onClick={fetchCourses} className="common-btn">
          Try again
        </button>
      </div>
    );
  } else if (courses.length === 0) {
    content = <p>There are no courses yet. Please come back later.</p>;
  } else {
    content = (
      <div className="courses-cards">
        {courses.map((course) => (
          <CourseCard key={course._id} course={course} />
        ))}
      </div>
    );
  }

  return (
    <div className="courses">
      <h2>Available Courses</h2>
      {content}
    </div>
  );
};

export default Courses;
