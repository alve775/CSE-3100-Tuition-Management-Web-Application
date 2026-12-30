import { useEffect, useRef } from "react";
import { useCourseVolumes } from "../../components/book/useCourseVolumes.js";
import { CoursesData } from "../../components/context/CoursesContext.jsx";
import { MyCoursesData } from "../../components/context/MyCoursesContext.jsx";
import { UserData } from "../../components/context/UserContext.jsx";
import { canEdit } from "../../roles.js";

// One empty list so callers do not see a fresh array while loading or on error.
const none = [];

// Picks the courses for the homepage shelf by role, keeping each book's catalogue cloth.
// Visitors and admins see the full catalogue, instructors see their own courses, and students
// see the courses they are taking in enrollment order.
export function useShelfCourses() {
  const { user, loading: userLoading } = UserData();
  const { courses: catalogue } = CoursesData();
  const {
    entries,
    loading: entriesLoading,
    error: entriesError,
    refreshMyCourses,
  } = MyCoursesData();

  const isStudent = !userLoading && user?.role === "user";
  const {
    volumes,
    loading: coursesLoading,
    error: coursesError,
    loadCourses,
  } = useCourseVolumes(isStudent ? entries : none);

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

  const loading = userLoading || coursesLoading || (isStudent && entriesLoading);
  const error = loading ? "" : coursesError || (isStudent ? entriesError : "");

  const retry = () => {
    if (coursesError) loadCourses();
    if (isStudent && entriesError) refreshMyCourses();
  };

  let courses = none;
  if (!loading && !error) {
    if (isStudent) courses = volumes.map(({ course }) => course);
    else if (user?.role === "instructor") courses = catalogue.filter((course) => canEdit(user, course));
    else courses = catalogue;
  }

  return { courses, loading, error, retry };
}
