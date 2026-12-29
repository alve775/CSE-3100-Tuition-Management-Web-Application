import { screen, within } from "@testing-library/react";
import axios from "axios";
import { describe, expect, it } from "vitest";
import { ann, openApp } from "./helpers.jsx";

describe("Routes", () => {
  it("/account sends a logged-out visitor to the login page", async () => {
    openApp("/account");

    expect(await screen.findByRole("heading", { name: "Login" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/login");
  });

  it("/account shows the profile, and Logout logs the user out", async () => {
    localStorage.setItem("token", "saved-token");
    axios.get.mockResolvedValue({ data: { user: ann } });
    const user = openApp("/account");

    expect(await screen.findByText("Name - Ann")).toBeInTheDocument();
    expect(screen.getByText("Email - ann@example.com")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Logout" }));

    expect(await screen.findByRole("heading", { name: "Login" })).toBeInTheDocument();
    const header = within(screen.getByRole("banner"));
    expect(header.getByRole("link", { name: "Login" })).toBeInTheDocument();
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("an unknown URL shows the 404 page with a link home", async () => {
    const user = openApp("/no/such/page");
    expect(screen.getByRole("heading", { name: /404/ })).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Go to Home" }));
    expect(await screen.findByRole("heading", { name: "Welcome!" })).toBeInTheDocument();
  });
});
