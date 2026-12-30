import { screen, within } from "@testing-library/react";
import axios from "axios";
import { describe, expect, it } from "vitest";
import { ann, openApp } from "./helpers.jsx";

describe("Routes", () => {
  it("/account sends a logged-out visitor to the login page", async () => {
    openApp("/account");

    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/login");
  });

  it("/account shows the profile, and Log out logs the user out", async () => {
    localStorage.setItem("token", "saved-token");
    axios.get.mockImplementation(async (url) =>
      url.endsWith("/api/user/me") ? { data: { user: ann } } : { data: { courses: [] } }
    );
    const user = openApp("/account");

    expect(await screen.findByText("Ann")).toBeInTheDocument();
    expect(screen.getByText("ann@example.com")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Log out" }));

    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
    const header = within(screen.getByRole("banner"));
    expect(header.getByRole("link", { name: "Log in" })).toBeInTheDocument();
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("an unknown URL shows the 404 page with a link home", async () => {
    const user = openApp("/no/such/page");
    expect(screen.getByRole("heading", { name: "This page is missing" })).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Go to the home page" }));
    expect(await screen.findByRole("heading", { name: "Take one subject and learn it properly." })).toBeInTheDocument();
  });
});
