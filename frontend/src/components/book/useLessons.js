import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { server } from "../../config.js";

// Gets the lessons of a course from the server, in the order in which they are taught.
export async function fetchLessons(courseId) {
  const { data } = await axios.get(`${server}/api/course/${courseId}/lectures`);
  if (!data.lectures) throw new Error("The answer has no lesson list");
  return data.lectures;
}

// Loads the lessons of a course.
//
// lessons: null while we wait for the server
// failed: true when there is nothing to show because loading went wrong
// loadLessons: loads them again. The old ones stay until the new ones are there.
//
// While courseId is undefined, because the course is not known yet, nothing is loaded.
export function useLessons(courseId) {
  const [list, setList] = useState({ courseId, lessons: null, failed: false });

  const loadLessons = useCallback(async () => {
    // If the reader opens another course before the reply is here, ignore the old reply.
    const updateList = (change) =>
      setList((old) => (old.courseId === courseId ? { ...old, ...change(old) } : old));

    try {
      const lessons = await fetchLessons(courseId);
      updateList(() => ({ lessons, failed: false }));
    } catch {
      updateList(({ lessons }) => ({ failed: !lessons }));
    }
  }, [courseId]);

  useEffect(() => {
    setList({ courseId, lessons: null, failed: false });
    if (courseId) loadLessons();
  }, [courseId, loadLessons]);

  // Right after opening another course, the list is still the one of the course before.
  const isCurrent = list.courseId === courseId;
  return {
    lessons: isCurrent ? list.lessons : null,
    failed: isCurrent && list.failed,
    loadLessons,
  };
}
