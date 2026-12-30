import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import toast from "react-hot-toast";
import { api, getErrorMessage, showError } from "../../api.js";
import { UserData } from "./UserContext.jsx";

const MyCoursesContext = createContext();

// One and the same empty list, so that pages do not see a new one on every render
const none = [];

// Puts an entry in the place of the old one of the same course. A new one goes to the front,
// because the server also sends the last joined course first.
const withEntry = (entries, entry) =>
  entries.some(({ course }) => course === entry.course)
    ? entries.map((old) => (old.course === entry.course ? entry : old))
    : [entry, ...entries];

// The courses the logged-in user takes, and how far they are in each. The server sends an
// "entry" for every course: { course: its id, lessons: how many, done: [ids], next: id or null }
export const MyCoursesProvider = ({ children }) => {
  const { user, loading: userLoading } = UserData();
  const userId = user?._id;

  // The list remembers whose it is. "entries" is null until the server has sent them.
  const [list, setList] = useState({ userId, entries: null, error: "" });
  const revision = useRef(0);
  const activeUser = useRef(userId);
  const lastTick = useRef(Promise.resolve());

  // Changes the list, unless somebody else is logged in by now.
  // "change" gets the old list and gives back the parts that are different.
  const updateList = useCallback(
    (change) => {
      setList((old) => (old.userId === userId ? { ...old, ...change(old) } : old));
    },
    [userId]
  );

  // For after a change that this file does not know about, such as a deleted lesson.
  // The page on screen stays while this loads, and if it fails, the old list stays.
  const refreshMyCourses = useCallback(async () => {
    // An upload or deletion started by the previous user may have just finished.
    if (!userId || userId !== activeUser.current || !localStorage.getItem("token")) return;
    const request = ++revision.current;
    // Without an old list this is a new first try, so go back to loading.
    updateList((old) => (old.entries ? {} : { error: "" }));
    try {
      const { courses } = await api.get("/api/my/courses");
      if (request !== revision.current) return;
      if (!courses) throw new Error("The answer has no course list");
      updateList(() => ({ entries: courses, error: "" }));
    } catch (error) {
      if (request !== revision.current) return;
      updateList((old) => (old.entries ? {} : { error: getErrorMessage(error) }));
    }
  }, [userId, updateList]);

  // Every user starts with an empty list, and so does the visitor after logging out.
  useEffect(() => {
    activeUser.current = userId;
    lastTick.current = Promise.resolve();
    setList({ userId, entries: null, error: "" });
    refreshMyCourses();
  }, [userId, refreshMyCourses]);

  // The saved entry is newer than any list that was already on the way.
  const saveEntry = useCallback((course) => {
    revision.current++;
    updateList(({ entries }) => ({ entries: withEntry(entries ?? none, course), error: "" }));
  }, [updateList]);

  // Joins a course. Gives back its entry, or undefined if it did not work.
  const takeCourse = useCallback(
    async (courseId) => {
      const token = localStorage.getItem("token");
      try {
        const { message, course } = await api.post(`/api/course/${courseId}/enroll`);
        if (token !== localStorage.getItem("token")) return;
        saveEntry(course);
        toast.success(message);
        return course;
      } catch (error) {
        showError(error);
      }
    },
    [saveEntry]
  );

  // Ticks off a lesson, or takes the tick away. Gives back whether it worked.
  const markDone = useCallback(
    (lectureId, isDone) => {
      const path = `/api/lecture/${lectureId}/done`;
      const token = localStorage.getItem("token");
      // Keep clicks in order even if the reader leaves the lesson and comes back.
      // Never send a waiting change with the next reader's credentials.
      lastTick.current = lastTick.current.then(async () => {
        if (!token || token !== localStorage.getItem("token")) return false;
        try {
          const { course } = await (isDone ? api.put(path) : api.delete(path));
          if (token !== localStorage.getItem("token")) return false;
          saveEntry(course);
          return true;
        } catch (error) {
          if (token === localStorage.getItem("token")) showError(error);
          return false;
        }
      });
      return lastTick.current;
    },
    [saveEntry]
  );

  // Right after logging in or out, the list still belongs to the user before. Not using it
  // then means that a page never shows the wrong button, not even for a moment.
  const current = list.userId === userId ? list : { entries: null, error: "" };
  const { error } = current;
  const entries = current.entries ?? none;
  const loading = userLoading || (userId !== undefined && !current.entries && !error);

  const entryFor = (courseId) => entries.find(({ course }) => course === courseId);

  return (
    <MyCoursesContext.Provider
      value={{ entries, loading, error, entryFor, refreshMyCourses, takeCourse, markDone }}
    >
      {children}
    </MyCoursesContext.Provider>
  );
};

MyCoursesProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export const MyCoursesData = () => useContext(MyCoursesContext);
