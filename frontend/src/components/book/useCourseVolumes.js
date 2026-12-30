import { useEffect, useState } from "react";
import { CoursesData } from "../context/CoursesContext.jsx";

// Teach and My courses get IDs that may be newer than the shared catalogue.
// Look up missing books once. If an ID is still absent, the course was removed.
export function useCourseVolumes(entries) {
  const { courses, loading, error, loadCourses } = CoursesData();
  const byId = new Map(courses.map((course) => [course._id, course]));
  const volumes = [];
  const missing = [];
  for (const entry of entries ?? []) {
    const course = byId.get(entry.course);
    if (course) volumes.push({ entry, course });
    else missing.push(entry.course);
  }

  const [checked, setChecked] = useState("");
  const ids = missing.join(",");
  const needsLookup = !loading && !error && ids !== "" && ids !== checked;
  useEffect(() => {
    if (needsLookup) {
      setChecked(ids);
      loadCourses();
    }
  }, [needsLookup, ids, loadCourses]);

  return { volumes, loading: loading || needsLookup, error, loadCourses };
}
