// Local study state for one reader, course and lesson.
// Stores only non-sensitive study fields (lamp preference, resume timestamp,
// private notes and manual bookmarks) — never auth tokens, video keys or URLs.

const STATE_PREFIX = "tuition.readingDesk.v1";
const LAMP_PREFIX = "tuition.readingDesk.lamp.v1";
const MAX_NOTE_LENGTH = 4000;
const MAX_BOOKMARK_LABEL_LENGTH = 140;
const MAX_NOTES = 200;
const MAX_BOOKMARKS = 100;

// In-memory fallback used when browser storage is blocked, private or full.
const memoryStore = new Map();

const encodeSegment = (value) => encodeURIComponent(String(value ?? "unknown").trim() || "unknown");

export const studyStorageKey = (userId, courseId, lessonId) =>
  `${STATE_PREFIX}:${encodeSegment(userId)}:${encodeSegment(courseId)}:${encodeSegment(lessonId)}`;

export const lampStorageKey = (userId) => `${LAMP_PREFIX}:${encodeSegment(userId)}`;

export function normalizeSeconds(value) {
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) return 0;
  return Math.round(numeric * 10) / 10;
}

// 0 -> "0:00", 42.6 -> "0:42", 754.2 -> "12:34", 3725 -> "1:02:05"
export function formatTimestamp(seconds) {
  const whole = Math.floor(normalizeSeconds(seconds));
  const twoDigits = (number) => String(number).padStart(2, "0");
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor(whole / 60) % 60;
  const start = hours > 0 ? `${hours}:${twoDigits(minutes)}` : String(minutes);
  return `${start}:${twoDigits(whole % 60)}`;
}

export function createEntryId(prefix) {
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${random}`;
}

function readRaw(key) {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return { value: window.localStorage.getItem(key), storageAvailable: true };
    }
  } catch {
    // Fall back to in-memory storage when localStorage is restricted.
  }
  return { value: memoryStore.has(key) ? memoryStore.get(key) : null, storageAvailable: false };
}

function writeRaw(key, value) {
  memoryStore.set(key, value);
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(key, value);
      return true;
    }
  } catch {
    // QuotaExceededError, SecurityError, or unavailable storage — keep memory fallback.
  }
  return false;
}

function sanitizeLampMode(mode) {
  return mode === "dark" || mode === "light" ? mode : undefined;
}

function sanitizeNotes(notes) {
  if (!Array.isArray(notes)) return [];
  const clean = [];
  for (const item of notes) {
    if (!item || typeof item !== "object") continue;
    if (typeof item.id !== "string" || !item.id.trim()) continue;
    if (typeof item.text !== "string") continue;
    const text = item.text.trim().slice(0, MAX_NOTE_LENGTH);
    if (!text) continue;
    const createdAt = Number.isFinite(item.createdAt) ? item.createdAt : Date.now();
    const updatedAt = Number.isFinite(item.updatedAt) ? item.updatedAt : createdAt;
    clean.push({
      id: item.id,
      time: normalizeSeconds(item.time),
      text,
      createdAt,
      updatedAt,
    });
    if (clean.length >= MAX_NOTES) break;
  }
  return clean.sort((a, b) => a.time - b.time || a.createdAt - b.createdAt);
}

function sanitizeBookmarks(bookmarks) {
  if (!Array.isArray(bookmarks)) return [];
  const clean = [];
  for (const item of bookmarks) {
    if (!item || typeof item !== "object") continue;
    if (typeof item.id !== "string" || !item.id.trim()) continue;
    const time = normalizeSeconds(item.time);
    const rawLabel = typeof item.label === "string" ? item.label.trim() : "";
    const label = (rawLabel || `Bookmark at ${formatTimestamp(time)}`).slice(0, MAX_BOOKMARK_LABEL_LENGTH);
    const createdAt = Number.isFinite(item.createdAt) ? item.createdAt : Date.now();
    clean.push({
      id: item.id,
      time,
      label,
      createdAt,
    });
    if (clean.length >= MAX_BOOKMARKS) break;
  }
  return clean.sort((a, b) => a.time - b.time || a.createdAt - b.createdAt);
}

export function loadLampPreference(userId) {
  const { value, storageAvailable } = readRaw(lampStorageKey(userId));
  return {
    lampMode: sanitizeLampMode(value) ?? "light",
    storageAvailable,
  };
}

export function saveLampPreference(userId, lampMode) {
  const safeMode = sanitizeLampMode(lampMode) ?? "light";
  return writeRaw(lampStorageKey(userId), safeMode);
}

export function loadStudyState(userId, courseId, lessonId) {
  const key = studyStorageKey(userId, courseId, lessonId);
  const { value, storageAvailable } = readRaw(key);
  const fallbackLamp = loadLampPreference(userId);

  if (!value) {
    return {
      resumeTime: 0,
      notes: [],
      bookmarks: [],
      lampMode: fallbackLamp.lampMode,
      storageAvailable: storageAvailable && fallbackLamp.storageAvailable,
    };
  }

  try {
    const parsed = JSON.parse(value);
    if (!parsed || typeof parsed !== "object") {
      throw new Error("Invalid study state");
    }
    return {
      resumeTime: normalizeSeconds(parsed.resumeTime),
      notes: sanitizeNotes(parsed.notes),
      bookmarks: sanitizeBookmarks(parsed.bookmarks),
      lampMode: sanitizeLampMode(parsed.lampMode) ?? fallbackLamp.lampMode,
      storageAvailable: storageAvailable && fallbackLamp.storageAvailable,
    };
  } catch {
    return {
      resumeTime: 0,
      notes: [],
      bookmarks: [],
      lampMode: fallbackLamp.lampMode,
      storageAvailable: storageAvailable && fallbackLamp.storageAvailable,
    };
  }
}

export function saveStudyState(userId, courseId, lessonId, state) {
  const key = studyStorageKey(userId, courseId, lessonId);
  const lampMode = sanitizeLampMode(state?.lampMode);
  const payload = {
    version: 1,
    ...(lampMode ? { lampMode } : {}),
    resumeTime: normalizeSeconds(state?.resumeTime),
    notes: sanitizeNotes(state?.notes),
    bookmarks: sanitizeBookmarks(state?.bookmarks),
    updatedAt: Date.now(),
  };
  const persistedLesson = writeRaw(key, JSON.stringify(payload));
  const persistedLamp = lampMode ? saveLampPreference(userId, lampMode) : true;
  return { persisted: persistedLesson && persistedLamp, payload };
}

export function clearMemoryFallback() {
  memoryStore.clear();
}
