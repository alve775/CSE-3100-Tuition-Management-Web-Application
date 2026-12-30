import { createContext, useCallback, useContext, useEffect, useState } from "react";
import PropTypes from "prop-types";
import axios from "axios";
import { server } from "../../config.js";
import { clothFor } from "../book/cloths.js";

const CoursesContext = createContext();

// The API always sends these, but a course that was edited by hand in the database can lack
// one. Without a text here, that single course would break every page.
const emptyCourse = { title: "Untitled", description: "", category: "Other", createdBy: "" };

// Loads the course list once and shares it with every page,
// so moving between pages does not load it again.
export const CoursesProvider = ({ children }) => {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // useCallback keeps this the same function on every render,
  // so the effect below runs once and not after each render.
  const loadCourses = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await axios.get(`${server}/api/course/all`);
      if (!data.courses) throw new Error("The answer has no course list");
      // The cloth depends on the place in the full list, so a course looks the same on every
      // page and neighbours on the shelf never have the same colour.
      setCourses(
        data.courses.map((course, index) => ({ ...emptyCourse, ...course, cloth: clothFor(index) }))
      );
    } catch (error) {
      // There is no response when the server is not running.
      setError(error.response?.data?.message || "Please check your connection.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  return (
    <CoursesContext.Provider value={{ courses, loading, error, loadCourses }}>
      {children}
    </CoursesContext.Provider>
  );
};

CoursesProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export const CoursesData = () => useContext(CoursesContext);
