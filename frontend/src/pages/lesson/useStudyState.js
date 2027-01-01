import { useCallback, useEffect, useRef, useState } from "react";
import {
  createEntryId,
  formatTimestamp,
  loadStudyState,
  normalizeSeconds,
  saveStudyState,
} from "./studyState.js";

// Manages persistent study state (brass lamp mode, automatic precise resume,
// timestamped private notes and manual bookmarks) scoped per user, course and lesson.
export function useStudyState(userId, courseId, lessonId) {
  const scopeKey = `${userId ?? "guest"}::${courseId ?? ""}::${lessonId ?? ""}`;
  const [bundle, setBundle] = useState(() => ({
    scopeKey,
    ...loadStudyState(userId, courseId, lessonId),
  }));

  useEffect(() => {
    setBundle({
      scopeKey,
      ...loadStudyState(userId, courseId, lessonId),
    });
  }, [scopeKey, userId, courseId, lessonId]);

  const active =
    bundle.scopeKey === scopeKey
      ? bundle
      : { scopeKey, ...loadStudyState(userId, courseId, lessonId) };

  const activeScopeRef = useRef(scopeKey);
  activeScopeRef.current = scopeKey;

  // Scope-bound updater: if an unmount callback fires after the user already moved
  // to another lesson, it persists to the original lesson's key without touching the new one.
  const commit = useCallback(
    (updater) => {
      if (activeScopeRef.current !== scopeKey) {
        const stored = loadStudyState(userId, courseId, lessonId);
        const draft = updater(stored);
        if (draft && draft !== stored) {
          saveStudyState(userId, courseId, lessonId, draft);
        }
        return;
      }

      setBundle((previous) => {
        const base =
          previous.scopeKey === scopeKey
            ? previous
            : { scopeKey, ...loadStudyState(userId, courseId, lessonId) };
        const draft = updater(base);
        if (!draft || draft === base) return base;
        const { persisted, payload } = saveStudyState(userId, courseId, lessonId, draft);
        return {
          scopeKey,
          resumeTime: payload.resumeTime,
          notes: payload.notes,
          bookmarks: payload.bookmarks,
          lampMode: payload.lampMode ?? base.lampMode,
          storageAvailable: persisted,
        };
      });
    },
    [scopeKey, userId, courseId, lessonId]
  );

  const toggleLamp = useCallback(() => {
    commit((prev) => ({
      ...prev,
      lampMode: prev.lampMode === "dark" ? "light" : "dark",
    }));
  }, [commit]);

  const recordResume = useCallback(
    (seconds) => {
      const nextTime = normalizeSeconds(seconds);
      commit((prev) => {
        if (Math.abs(prev.resumeTime - nextTime) < 0.05) return prev;
        return { ...prev, resumeTime: nextTime };
      });
    },
    [commit]
  );

  const clearResume = useCallback(() => {
    commit((prev) => (prev.resumeTime === 0 ? prev : { ...prev, resumeTime: 0 }));
  }, [commit]);

  const addNote = useCallback(
    (time, text) => {
      const cleanText = String(text ?? "").trim();
      if (!cleanText) return null;
      const now = Date.now();
      const note = {
        id: createEntryId("note"),
        time: normalizeSeconds(time),
        text: cleanText,
        createdAt: now,
        updatedAt: now,
      };
      commit((prev) => ({ ...prev, notes: [...prev.notes, note] }));
      return note;
    },
    [commit]
  );

  const updateNote = useCallback(
    (noteId, text) => {
      const cleanText = String(text ?? "").trim();
      if (!cleanText) return false;
      commit((prev) => ({
        ...prev,
        notes: prev.notes.map((note) =>
          note.id === noteId ? { ...note, text: cleanText, updatedAt: Date.now() } : note
        ),
      }));
      return true;
    },
    [commit]
  );

  const deleteNote = useCallback(
    (noteId) => {
      commit((prev) => ({
        ...prev,
        notes: prev.notes.filter((note) => note.id !== noteId),
      }));
    },
    [commit]
  );

  const addBookmark = useCallback(
    (time, label) => {
      const normalized = normalizeSeconds(time);
      const cleanLabel = String(label ?? "").trim() || `Bookmark at ${formatTimestamp(normalized)}`;
      const bookmark = {
        id: createEntryId("bm"),
        time: normalized,
        label: cleanLabel,
        createdAt: Date.now(),
      };
      commit((prev) => ({ ...prev, bookmarks: [...prev.bookmarks, bookmark] }));
      return bookmark;
    },
    [commit]
  );

  const deleteBookmark = useCallback(
    (bookmarkId) => {
      commit((prev) => ({
        ...prev,
        bookmarks: prev.bookmarks.filter((bookmark) => bookmark.id !== bookmarkId),
      }));
    },
    [commit]
  );

  return {
    lampMode: active.lampMode,
    isDark: active.lampMode === "dark",
    resumeTime: active.resumeTime,
    notes: active.notes,
    bookmarks: active.bookmarks,
    storageAvailable: active.storageAvailable,
    toggleLamp,
    recordResume,
    clearResume,
    addNote,
    updateNote,
    deleteNote,
    addBookmark,
    deleteBookmark,
  };
}
