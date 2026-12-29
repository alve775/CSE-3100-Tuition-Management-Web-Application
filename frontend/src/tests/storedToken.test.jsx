import { screen } from "@testing-library/react";
import axios from "axios";
import { beforeEach, describe, expect, it } from "vitest";
import { ann, networkError, openApp, serverError } from "./helpers.jsx";

// The app was used before, so a token is already saved when it opens.
describe("Stored token", () => {
  beforeEach(() => {
    localStorage.setItem("token", "saved-token");
  });

  it("logs the user in when the server accepts it", async () => {
    axios.get.mockResolvedValue({ data: { user: ann } });
    openApp("/");

    expect(await screen.findByRole("link", { name: "Account" })).toBeInTheDocument();
    expect(axios.get).toHaveBeenCalledWith("http://api.test/api/user/me", {
      headers: { token: "saved-token" },
    });
  });

  it("is removed when the server rejects it with 401", async () => {
    axios.get.mockRejectedValue(serverError(401, "Please Login"));
    openApp("/");

    // The Login link appears once the check is finished.
    expect(await screen.findByRole("link", { name: "Login" })).toBeInTheDocument();
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("is kept when the network fails", async () => {
    axios.get.mockRejectedValue(networkError());
    openApp("/");

    expect(await screen.findByText(/cannot reach the server/i)).toBeInTheDocument();
    expect(localStorage.getItem("token")).toBe("saved-token");
  });

  it("is kept when the server has a problem (500)", async () => {
    axios.get.mockRejectedValue(serverError(500, "Database is down"));
    openApp("/");

    expect(await screen.findByText("Database is down")).toBeInTheDocument();
    expect(localStorage.getItem("token")).toBe("saved-token");
  });
});
