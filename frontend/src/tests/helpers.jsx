import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios, { AxiosError } from "axios";
import App from "../App.jsx";
import { UserContextProvider } from "../components/context/UserContext.jsx";

export const ann = { _id: "u1", name: "Ann", email: "ann@example.com", role: "user" };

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

// The error axios throws when the server answers with a status like 400 or 500.
export function serverError(status, message) {
  const response = { status, data: { message } };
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
