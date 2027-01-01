import { useCallback, useEffect, useState } from "react";
import { api } from "../../api.js";

// Loads quizzes and assignments for a course (for watchers: enrolled learners and editors).
export function useCourseWork(courseId) {
  const [state, setState] = useState({ courseId, data: null, error: null });

  const loadWork = useCallback(async () => {
    if (!courseId) return;
    setState((old) => (old.courseId === courseId ? { ...old, error: null } : { courseId, data: null, error: null }));
    try {
      const data = await api.get(`/api/course/${courseId}/work`);
      setState((old) => (old.courseId === courseId ? { courseId, data, error: null } : old));
    } catch (error) {
      setState((old) => (old.courseId === courseId ? { ...old, error } : old));
    }
  }, [courseId]);

  useEffect(() => {
    setState({ courseId, data: null, error: null });
    loadWork();
  }, [courseId, loadWork]);

  const setData = useCallback(
    (updater) => {
      setState((old) => {
        if (old.courseId !== courseId || !old.data) return old;
        const next = typeof updater === "function" ? updater(old.data) : updater;
        return { ...old, data: next };
      });
    },
    [courseId]
  );

  const current = state.courseId === courseId ? state : { data: null, error: null };
  const loading = Boolean(courseId) && !current.data && !current.error;
  return { data: current.data, error: current.error, loading, loadWork, setData };
}
