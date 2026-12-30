import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import axios from "axios";
import { server } from "../../config.js";
import { clothFor } from "../book/cloths.js";

const CoursesContext = createContext();

// The API always sends these, but a course that was edited by hand in the database can lack
// one. Without a text here, that single course would break every page.
const emptyCourse = { title: "Untitled", description: "", category: "Other", createdBy: "" };

async function fetchCourses() {
  const { data } = await axios.get(`${server}/api/course/all`);
  if (!data.courses) throw new Error("The answer has no course list");
  // The cloth depends on the place in the full list, so a course looks the same on every
  // page and neighbours on the shelf never have the same colour.
  return data.courses.map((course, index) => ({ ...emptyCourse, ...course, cloth: clothFor(index) }));
}

// Share the catalogue across pages. A newer request or a save supersedes older replies.
export const CoursesProvider = ({ children }) => {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const revision = useRef(0);

  // useCallback keeps this the same function on every render,
  // so the effect below runs once and not after each render.
  const requestCourses = useCallback(async (quiet) => {
    const request = ++revision.current;
    if (!quiet) {
      setLoading(true);
      setError("");
    }
    try {
      const next = await fetchCourses();
      if (request !== revision.current) return;
      setCourses(next);
      setError("");
    } catch (error) {
      if (!quiet && request === revision.current) {
        setError(error.response?.data?.message || "Please check your connection.");
      }
    } finally {
      if (request === revision.current) setLoading(false);
    }
  }, []);

  const loadCourses = useCallback(() => requestCourses(false), [requestCourses]);
  // A background refresh keeps the existing catalogue visible, even on a network error.
  const refreshCourses = useCallback(() => requestCourses(true), [requestCourses]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  // A successful save already returns the whole course. A second network request
  // could fail and leave the teacher looking at a missing course.
  const rememberCourse = (saved) => {
    revision.current++;
    setLoading(false);
    setError("");
    setCourses((old) => {
      const index = old.findIndex((course) => course._id === saved._id);
      if (index < 0) return [...old, { ...saved, cloth: clothFor(old.length) }];
      return old.map((course, i) => i === index ? { ...saved, cloth: course.cloth } : course);
    });
  };

  // The server has confirmed the deletion. Don't leave a book on the shelf if
  // refreshing the catalogue afterwards fails or takes a long time.
  const removeCourse = (id) => {
    revision.current++;
    setLoading(false);
    setCourses((old) => old.filter((course) => course._id !== id)
      .map((course, index) => ({ ...course, cloth: clothFor(index) })));
  };

  return (
    <CoursesContext.Provider value={{ courses, loading, error, loadCourses, refreshCourses, rememberCourse, removeCourse }}>
      {children}
    </CoursesContext.Provider>
  );
};

CoursesProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export const CoursesData = () => useContext(CoursesContext);
