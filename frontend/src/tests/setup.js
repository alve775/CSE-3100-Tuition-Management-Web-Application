// Runs before every test file (see "setupFiles" in vite.config.js).
import "@testing-library/jest-dom/vitest";
import axios from "axios";
import toast from "react-hot-toast";
import { afterEach, beforeEach, vi } from "vitest";

// jsdom has no matchMedia, but react-hot-toast calls it when it shows a message.
window.matchMedia = () => ({ matches: false });
// It has no scrolling either, and ScrollToTop.jsx uses it.
window.scrollTo = () => {};

beforeEach(() => {
  localStorage.clear();

  // Tests never use the real network. Each test says what the server answers,
  // for example: axios.get.mockResolvedValue({ data: { courses: [] } })
  vi.spyOn(axios, "get").mockRejectedValue(new Error("No answer set for axios.get"));
  vi.spyOn(axios, "post").mockRejectedValue(new Error("No answer set for axios.post"));
});

afterEach(() => {
  vi.restoreAllMocks();
  // Messages live outside React, so without this they show up in the next test.
  toast.remove();
});
