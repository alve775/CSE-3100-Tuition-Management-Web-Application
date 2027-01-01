import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearMemoryFallback,
  formatTimestamp,
  loadStudyState,
  normalizeSeconds,
  saveStudyState,
  studyStorageKey,
} from "../pages/lesson/studyState.js";

describe("studyState helpers", () => {
  beforeEach(() => {
    clearMemoryFallback();
  });

  it("normalizes and formats playback timestamps cleanly", () => {
    expect(normalizeSeconds(-5)).toBe(0);
    expect(normalizeSeconds(Number.NaN)).toBe(0);
    expect(normalizeSeconds(83.46)).toBe(83.5);

    expect(formatTimestamp(0)).toBe("0:00");
    expect(formatTimestamp(42.9)).toBe("0:42");
    expect(formatTimestamp(754.2)).toBe("12:34");
    expect(formatTimestamp(3725.8)).toBe("1:02:05");
  });

  it("scopes study state per user, course, and lesson and strips unsafe fields", () => {
    saveStudyState("u1", "c1", "l1", {
      lampMode: "dark",
      resumeTime: 64.44,
      notes: [
        { id: "n2", time: 90, text: "Second", createdAt: 2 },
        { id: "n1", time: 12.3, text: "  First  ", createdAt: 1 },
        { id: "bad", time: 10, text: "   " },
      ],
      bookmarks: [
        { id: "b1", time: 45.2, label: "Key proof", createdAt: 1 },
      ],
      token: "secret-jwt-token",
      videoUrl: "http://api.test/api/lecture/l1/video?key=secret",
    });

    const raw = localStorage.getItem(studyStorageKey("u1", "c1", "l1"));
    expect(raw).not.toContain("secret-jwt-token");
    expect(raw).not.toContain("http://api.test");
    expect(raw).not.toContain("?key=");

    const loaded = loadStudyState("u1", "c1", "l1");
    expect(loaded.lampMode).toBe("dark");
    expect(loaded.resumeTime).toBe(64.4);
    expect(loaded.notes.map((n) => [n.id, n.time, n.text])).toEqual([
      ["n1", 12.3, "First"],
      ["n2", 90, "Second"],
    ]);
    expect(loaded.bookmarks.map((b) => [b.id, b.time, b.label])).toEqual([
      ["b1", 45.2, "Key proof"],
    ]);

    // Isolated per lesson, course, and user
    const otherLesson = loadStudyState("u1", "c1", "l2");
    expect(otherLesson.resumeTime).toBe(0);
    expect(otherLesson.notes).toEqual([]);
    expect(otherLesson.bookmarks).toEqual([]);
    // Same user keeps their desk lamp preference across lessons
    expect(otherLesson.lampMode).toBe("dark");

    const otherCourse = loadStudyState("u1", "c2", "l1");
    expect(otherCourse.resumeTime).toBe(0);
    expect(otherCourse.notes).toEqual([]);

    const otherUser = loadStudyState("u2", "c1", "l1");
    expect(otherUser.resumeTime).toBe(0);
    expect(otherUser.notes).toEqual([]);
    expect(otherUser.bookmarks).toEqual([]);
    expect(otherUser.lampMode).toBe("light");
  });

  it("handles corrupt stored JSON gracefully without throwing", () => {
    localStorage.setItem(studyStorageKey("u1", "c1", "l1"), "{not valid json");
    const loaded = loadStudyState("u1", "c1", "l1");
    expect(loaded).toEqual({
      resumeTime: 0,
      notes: [],
      bookmarks: [],
      lampMode: "light",
      storageAvailable: true,
    });
  });

  it("falls back to in-memory storage when localStorage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });

    const { persisted } = saveStudyState("u1", "c1", "l1", {
      lampMode: "dark",
      resumeTime: 28.5,
      notes: [{ id: "n1", time: 28.5, text: "Memory fallback note", createdAt: 1 }],
      bookmarks: [],
    });

    expect(persisted).toBe(false);
    const loaded = loadStudyState("u1", "c1", "l1");
    expect(loaded.storageAvailable).toBe(false);
    expect(loaded.lampMode).toBe("dark");
    expect(loaded.resumeTime).toBe(28.5);
    expect(loaded.notes).toHaveLength(1);
    expect(loaded.notes[0].text).toBe("Memory fallback note");
  });
});
