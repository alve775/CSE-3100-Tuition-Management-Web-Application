import { screen, within } from "@testing-library/react";
import axios from "axios";
import { beforeEach, describe, expect, it } from "vitest";
import { ann, networkError, openApp, serverError } from "./helpers.jsx";

// Answers the request for the user. The app also asks for the courses when it
// opens, and gets an empty list.
function answerUserRequest(answer) {
  axios.get.mockImplementation(async (url) =>
    url.endsWith("/api/user/me") ? answer() : { data: { courses: [] } }
  );
}

// The app was used before, so a token is already saved when it opens.
describe("Stored token", () => {
  beforeEach(() => {
    localStorage.setItem("token", "saved-token");
  });

  it("logs the user in when the server accepts it", async () => {
    answerUserRequest(() => ({ data: { user: ann } }));
    openApp("/");

    const mainNav = screen.getByRole("navigation", { name: "Main" });
    expect(await within(mainNav).findByRole("link", { name: "Account" })).toBeInTheDocument();
    expect(axios.get).toHaveBeenCalledWith("http://api.test/api/user/me", {
      headers: { token: "saved-token" },
    });
  });

  it("is removed when the server rejects it with 401", async () => {
    answerUserRequest(() => Promise.reject(serverError(401, "Please Login")));
    openApp("/");

    // The "Log in" link in the header appears once the check is finished.
    const mainNav = screen.getByRole("navigation", { name: "Main" });
    expect(await within(mainNav).findByRole("link", { name: "Log in" })).toBeInTheDocument();
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("is kept when the network fails", async () => {
    answerUserRequest(() => Promise.reject(networkError()));
    openApp("/");

    expect(await screen.findByText(/cannot reach the server/i)).toBeInTheDocument();
    expect(localStorage.getItem("token")).toBe("saved-token");
  });

  it("is kept when the server has a problem (500)", async () => {
    answerUserRequest(() => Promise.reject(serverError(500, "Database is down")));
    openApp("/");

    expect(await screen.findByText("Database is down")).toBeInTheDocument();
    expect(localStorage.getItem("token")).toBe("saved-token");
  });
});
