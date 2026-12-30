// How far a student is in a course, in words. In one place, so every page says the same.

// 3 and 8 -> "3 of 8 lessons done"
export const progressText = (done, lessons) =>
  `${done} of ${lessons} ${lessons === 1 ? "lesson" : "lessons"} done`;

// The name of the link that leads to the next lesson of an entry, see MyCoursesContext.jsx.
export function goOnText({ done, lessons }) {
  if (done.length === 0) return "Start";
  return done.length < lessons ? "Continue" : "Watch again";
}
