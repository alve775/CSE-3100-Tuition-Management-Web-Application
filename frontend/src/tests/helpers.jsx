import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios, { AxiosError } from "axios";
import { vi } from "vitest";
import App from "../App.jsx";
import { UserContextProvider } from "../components/context/UserContext.jsx";

export const ann = { _id: "u1", name: "Ann", email: "ann@example.com", role: "user" };
export const ivy = { _id: "u2", name: "Ivy", email: "ivy@example.com", role: "instructor" };
export const adam = { _id: "u3", name: "Adam", email: "adam@example.com", role: "admin" };

// Makes this person logged in when the app opens. It saves a token, and gives back the answers
// that the app then asks for. Put your own answers behind it to replace one of them:
//   answerGet({ ...asUser(ivy), "/api/course/all": { courses: [algebra] } })
export function asUser(person) {
  localStorage.setItem("token", "saved-token");
  return { "/api/user/me": { user: person }, "/api/my/courses": { courses: [] } };
}

// Opens the whole app at the given URL, the same way main.jsx does.
// Returns a pretend user who can type and click.
export function openApp(url) {
  window.history.pushState({}, "", url);
  render(
    <UserContextProvider>
      <App />
    </UserContextProvider>
  );
  return userEvent.setup();
}

// Opens the page on another device. "narrow" is a phone, and "lessMotion" is the setting for
// people who don't like movement. Call the result with new values to turn or resize the device,
// inside act().
export function deviceIs(device) {
  let current = device;
  const listeners = new Set();
  vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
    get matches() {
      return Boolean(query.includes("reduced-motion") ? current.lessMotion : current.narrow);
    },
    addEventListener: (_, listener) => listeners.add(listener),
    removeEventListener: (_, listener) => listeners.delete(listener),
  }));

  return (next) => {
    current = next;
    listeners.forEach((listener) => listener());
  };
}

// The error axios throws when the server answers with a status like 400 or 500.
// "errors" is the list for wrong fields: [{ field: "title", message: "Title is required" }]
export function serverError(status, message, errors) {
  const response = { status, data: { message, errors } };
  return new AxiosError("Request failed", undefined, undefined, undefined, response);
}

// The error axios throws when there is no answer at all.
export function networkError() {
  return new AxiosError("Network Error", "ERR_NETWORK");
}

// Says what the server answers to each GET request, by the end of the URL. For example:
//   answerGet({ "/api/course/all": { courses: [] }, "/api/user/me": serverError(500, "Oops") })
// An error is thrown, and everything else is the data of a normal answer.
export function answerGet(answers) {
  axios.get.mockImplementation(async (url) => {
    const path = Object.keys(answers).find((path) => url.endsWith(path));
    if (!path) throw new Error(`No answer set for ${url}`);
    if (answers[path] instanceof Error) throw answers[path];
    return { data: answers[path] };
  });
}

export const algebra = {
  _id: "c1",
  title: "Algebra",
  description: "Solve equations",
  category: "Maths",
  createdBy: "Teacher A",
  duration: 12,
  price: 4500,
  image: "uploads/algebra.png",
};
export const physics = {
  ...algebra,
  _id: "c2",
  title: "Physics",
  description: "Motion and light",
  category: "Science",
  duration: 1,
  price: 0,
  image: "",
};
