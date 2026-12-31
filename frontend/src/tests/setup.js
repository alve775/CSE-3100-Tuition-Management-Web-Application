// Runs before every test file (see "setupFiles" in vite.config.js).
import "@testing-library/jest-dom/vitest";
import axios from "axios";
import toast from "react-hot-toast";
import { afterEach, beforeEach, vi } from "vitest";

// jsdom has no matchMedia, but some components and react-hot-toast ask it about the device.
// This is a computer with a wide window. See deviceIs() in helpers.jsx for another one.
window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
// It has no scrolling either, and ScrollToTop.jsx uses it.
window.scrollTo = () => {};

// It knows <dialog>, but cannot open or close one. These do the same as a browser, also that
// Esc sends "cancel" first, which the page can stop, and then closes the dialog.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
  this.onkeydown = (event) => {
    if (event.key !== "Escape") return;
    const mayClose = this.dispatchEvent(new Event("cancel", { cancelable: true }));
    if (mayClose) this.close();
  };
};
HTMLDialogElement.prototype.close = function () {
  if (!this.open) return;
  this.open = false;
  this.dispatchEvent(new Event("close"));
};

beforeEach(() => {
  localStorage.clear();

  // Tests never use the real network. Each test says what the server answers,
  // for example: axios.get.mockResolvedValue({ data: { courses: [] } })
  for (const method of ["get", "post", "put", "delete"]) {
    vi.spyOn(axios, method).mockRejectedValue(new Error(`No answer set for axios.${method}`));
  }
});

afterEach(() => {
  vi.restoreAllMocks();
  // Messages live outside React, so without this they show up in the next test.
  toast.remove();
});
