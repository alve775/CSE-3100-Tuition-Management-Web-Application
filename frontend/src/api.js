import axios from "axios";
import toast from "react-hot-toast";
import { server } from "./config.js";

let onLoginEnd = () => {};

// UserContext sets what happens when the server does not accept the login any more.
// It gets the error, and the token that was sent with the request.
export const whenLoginEnds = (handler) => {
  onLoginEnd = handler;
};

// Adds the token to the settings of a request, and gives back the data of the answer.
async function send(config, request) {
  const token = localStorage.getItem("token");
  try {
    const { data } = await request({ ...config, headers: { ...config?.headers, token } });
    return data;
  } catch (error) {
    if (error.response?.status === 401) onLoginEnd(error, token);
    throw error;
  }
}

// Sends a request as the logged-in user and gives back the data of the answer.
// For example: const { courses } = await api.get("/api/my/courses")
//
// Not for logging in itself: there, 401 means a wrong password and not that the login ended.
export const api = {
  get: (path, config) => send(config, (settings) => axios.get(server + path, settings)),
  post: (path, body, config) => send(config, (settings) => axios.post(server + path, body, settings)),
  put: (path, body, config) => send(config, (settings) => axios.put(server + path, body, settings)),
  delete: (path, config) => send(config, (settings) => axios.delete(server + path, settings)),
};

// Turns a failed request into a message we can show to the user.
export function getErrorMessage(error) {
  // The server replied with an error, for example "Wrong password"
  if (error.response?.data?.message) {
    return error.response.data.message;
  }
  // There was no reply at all
  if (error.code === "ERR_NETWORK") {
    return "Cannot reach the server. Check your connection and try again.";
  }
  return "Something went wrong. Please try again.";
}

// Shows that message on top of the page. Use it for requests that go through "api".
// It leaves out a 401, because UserContext shows that one already.
export function showError(error) {
  if (error.response?.status !== 401) toast.error(getErrorMessage(error));
}

// The messages to show beside the fields of a form, for example { title: "Title is required" }.
// It is empty for every error that is not about a field.
export function getFieldErrors(error) {
  const messages = {};
  for (const { field, message } of error.response?.data?.errors ?? []) {
    // A field can have several problems. The first one is enough to go on.
    messages[field] ??= message;
  }
  return messages;
}
