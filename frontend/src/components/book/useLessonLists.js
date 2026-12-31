import { useCallback, useEffect, useRef, useState } from "react";
import { fetchLessons } from "./useLessons.js";

// Loads the lessons of several courses, each one only once.
//
// ids: the courses that the reader sees now, and those that may come next
//
// Gives back a function. For the id of a course it has the same three things as useLessons.js.
export function useLessonLists(ids) {
  const [lists, setLists] = useState({});
  const asked = useRef(new Set());

  const load = useCallback(async (id) => {
    const updateList = (change) => setLists((old) => ({ ...old, [id]: { ...old[id], ...change } }));
    try {
      updateList({ lessons: await fetchLessons(id), failed: false });
    } catch {
      updateList({ failed: true });
    }
  }, []);

  const wanted = ids.join(",");
  useEffect(() => {
    for (const id of wanted.split(",")) {
      if (id && !asked.current.has(id)) {
        asked.current.add(id);
        load(id);
      }
    }
  }, [wanted, load]);

  return (id) => ({
    lessons: lists[id]?.lessons ?? null,
    failed: lists[id]?.failed ?? false,
    loadLessons: () => load(id),
  });
}
