import { useCallback, useEffect, useState } from "react";
import { api } from "../../api.js";

// Loads one lesson, and the address of its video. That address works for a few hours.
//
// lecture, video: undefined while we wait for the server
// error: what axios threw, if it went wrong
// loadLesson: loads it again, for a new address. The old answer stays until the new one is
//             there. Gives back the error, or undefined if it worked.
export function useLesson(lessonId) {
  const [answer, setAnswer] = useState({ lessonId });

  const loadLesson = useCallback(async () => {
    // If the reader opens another lesson before the reply is here, ignore the old reply.
    const updateAnswer = (change) =>
      setAnswer((old) => (old.lessonId === lessonId ? { ...old, ...change } : old));

    updateAnswer({ error: undefined });
    try {
      const { lecture, video } = await api.get(`/api/lecture/${lessonId}`);
      updateAnswer({ lecture, video });
    } catch (error) {
      updateAnswer({ error });
      return error;
    }
  }, [lessonId]);

  useEffect(() => {
    setAnswer({ lessonId });
    loadLesson();
  }, [lessonId, loadLesson]);

  // Right after opening another lesson, the answer is still the one of the lesson before.
  const { lecture, video, error } = answer.lessonId === lessonId ? answer : {};
  return { lecture, video, error, loadLesson };
}
