import { useSyncExternalStore } from "react";
import { api } from "../../api.js";

// The lesson that is being saved now in each course: from the id of the course to
// { title, percent, cancel }. "percent" says how much of the video is uploaded, and is
// undefined when no video is sent.
//
// This is not the state of a component, because a component forgets everything when somebody
// opens another page. The upload goes on, and when they come back, the form finds it here.
const saves = new Map();

// A function for every form on the page, to draw it again after a change
const listeners = new Set();
const tellForms = () => listeners.forEach((listener) => listener());

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// Gives a component what is being saved in this course, or undefined.
export const useLessonSave = (courseId) =>
  useSyncExternalStore(subscribe, () => saves.get(courseId));

// While this listens, the browser asks before it closes the tab.
const askFirst = (event) => event.preventDefault();

export function cancelLessonSaves() {
  for (const save of saves.values()) save.cancel();
}

// Saves a new lesson, or the changes to "lesson" if there is one. "body" is the form.
export async function saveLesson(courseId, lesson, body) {
  const controller = new AbortController();
  const save = {
    title: body.get("title"),
    percent: body.has("file") ? 0 : undefined,
    cancel: () => controller.abort(),
  };
  const config = {
    signal: controller.signal,
    onUploadProgress: ({ progress = 0 }) => {
      // Not after the end, because that would turn off the form for ever.
      if (!body.has("file") || saves.get(courseId)?.cancel !== save.cancel) return;
      saves.set(courseId, { ...save, percent: Math.floor(progress * 100) });
      tellForms();
    },
  };

  saves.set(courseId, save);
  tellForms();
  window.addEventListener("beforeunload", askFirst);
  try {
    return lesson
      ? await api.put(`/api/lecture/${lesson._id}`, body, config)
      : await api.post(`/api/course/${courseId}`, body, config);
  } finally {
    saves.delete(courseId);
    tellForms();
    if (saves.size === 0) window.removeEventListener("beforeunload", askFirst);
  }
}
