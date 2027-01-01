import { useCallback, useEffect, useState } from "react";
import { api } from "../../api.js";

// Loads lesson discussion threads and replies (watchers only).
export function useDiscussion(lessonId) {
  const [state, setState] = useState({ lessonId, data: null, error: null });

  const loadDiscussion = useCallback(async () => {
    if (!lessonId) return;
    setState((old) =>
      old.lessonId === lessonId ? { ...old, error: null } : { lessonId, data: null, error: null }
    );
    try {
      const data = await api.get(`/api/lecture/${lessonId}/discussions`);
      setState((old) => (old.lessonId === lessonId ? { lessonId, data, error: null } : old));
    } catch (error) {
      setState((old) => (old.lessonId === lessonId ? { ...old, error } : old));
    }
  }, [lessonId]);

  useEffect(() => {
    setState({ lessonId, data: null, error: null });
    loadDiscussion();
  }, [lessonId, loadDiscussion]);

  const setData = useCallback(
    (updater) => {
      setState((old) => {
        if (old.lessonId !== lessonId || !old.data) return old;
        const next = typeof updater === "function" ? updater(old.data) : updater;
        return { ...old, data: next };
      });
    },
    [lessonId]
  );

  const current = state.lessonId === lessonId ? state : { data: null, error: null };
  const loading = Boolean(lessonId) && !current.data && !current.error;
  return { data: current.data, error: current.error, loading, loadDiscussion, setData };
}
