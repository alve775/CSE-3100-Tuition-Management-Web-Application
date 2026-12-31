import { useEffect, useRef } from "react";
import { useCourseVolumes } from "../../components/book/useCourseVolumes.js";
import { CoursesData } from "../../components/context/CoursesContext.jsx";
import { MyCoursesData } from "../../components/context/MyCoursesContext.jsx";
import { UserData } from "../../components/context/UserContext.jsx";
import { canEdit } from "../../roles.js";

// One empty list so callers do not see a fresh array while loading or on error.
const none = [];
const noop = () => {};

// Picks the courses for the personal shelf on the home page by role, keeping each book's
// catalogue cloth. Visitors have no personal shelf, students see the courses they take in
// enrollment order, instructors see the courses they own, and admins see the whole catalogue.
export function useShelfCourses() {
  const { user, loading: userLoading } = UserData();
  const { courses: catalogue, loadCourses } = CoursesData();
  const {
    entries,
    loading: entriesLoading,
    error: entriesError,
    refreshMyCourses,
  } = MyCoursesData();

  const isStudent = !userLoading && user?.role === "user";
  const hasEntries = isStudent && entries.length > 0;
  const {
    volumes,
    loading: coursesLoading,
    error: coursesError,
  } = useCourseVolumes(hasEntries ? entries : none);

  // Refresh enrollment data when returning to home with cached entries, without duplicating
  // the initial fetch that MyCoursesProvider already starts on mount or login.
  const refreshed = useRef(false);
  useEffect(() => {
    if (refreshed.current) return;
    refreshed.current = true;
    if (isStudent && !entriesLoading) {
      refreshMyCourses();
    }
  }, [isStudent, entriesLoading, refreshMyCourses]);

  if (userLoading) {
    return { courses: none, loading: true, error: "", retry: noop };
  }

  // A visitor has no personal shelf. The library below it loads on its own.
  if (!user) {
    return { courses: none, loading: false, error: "", retry: noop };
  }

  if (user.role === "user") {
    if (entriesLoading) {
      return { courses: none, loading: true, error: "", retry: noop };
    }

    if (entriesError) {
      return {
        courses: none,
        loading: false,
        error: entriesError,
        retry: () => {
          refreshMyCourses();
          if (coursesError) loadCourses();
        },
      };
    }

    // With no enrollments the shelf is confirmed empty, whether or not the catalogue loaded.
    if (entries.length === 0) {
      return { courses: none, loading: false, error: "", retry: noop };
    }

    const loading = coursesLoading;
    const error = loading ? "" : coursesError;
    const courses = !loading && !error ? volumes.map(({ course }) => course) : none;
    return {
      courses,
      loading,
      error,
      retry: () => {
        if (coursesError) loadCourses();
      },
    };
  }

  // Instructors see only the courses they own; admins see the whole library.
  const loading = coursesLoading;
  const error = loading ? "" : coursesError;
  const retry = () => {
    if (coursesError) loadCourses();
  };

  let courses = none;
  if (!loading && !error) {
    courses = user.role === "admin"
      ? catalogue
      : catalogue.filter((course) => canEdit(user, course));
  }

  return { courses, loading, error, retry };
}
