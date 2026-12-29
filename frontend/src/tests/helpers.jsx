import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError } from "axios";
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
