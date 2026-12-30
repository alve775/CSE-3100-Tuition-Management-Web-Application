import { useState } from "react";
import { MyCoursesData } from "../../components/context/MyCoursesContext.jsx";

// Which lessons of a course are done, and a function to change that. A tick shows at once,
// before the server has answered.
export function useTicks(courseId) {
  const { entryFor, markDone } = MyCoursesData();
  // Lesson id -> { value: true or false }, while the server has not answered yet
  const [changes, setChanges] = useState({});

  const saved = entryFor(courseId)?.done ?? [];
  const isDone = (lessonId) => changes[lessonId]?.value ?? saved.includes(lessonId);

  const tick = async (lessonId, value) => {
    const change = { value };
    setChanges((old) => ({ ...old, [lessonId]: change }));

    await markDone(lessonId, value);
    // Use the saved entry again unless the reader has already clicked again.
    setChanges((old) => (old[lessonId] === change ? { ...old, [lessonId]: undefined } : old));
  };

  return { isDone, tick };
}
