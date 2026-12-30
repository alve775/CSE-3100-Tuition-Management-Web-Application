import { screen, within } from "@testing-library/react";
import axios from "axios";
import { describe, expect, it } from "vitest";
import { ann, networkError, openApp, serverError } from "./helpers.jsx";

describe("Register", () => {
  async function fillInAndSubmit(user) {
    await user.type(screen.getByLabelText("Name"), "Ann");
    await user.type(screen.getByLabelText("Email"), "ann@example.com");
    await user.type(screen.getByLabelText("Password"), "password1");
    await user.click(screen.getByRole("button", { name: "Create account" }));
  }

  it("sends the form, stores the activation token and opens the verify page", async () => {
    axios.post.mockResolvedValue({
      data: { message: "OTP sent to your email", activationToken: "activation-abc" },
    });
    const user = openApp("/register");
    await fillInAndSubmit(user);

    expect(await screen.findByLabelText("Code")).toBeInTheDocument();
    expect(window.location.pathname).toBe("/verify");
    expect(localStorage.getItem("activationToken")).toBe("activation-abc");
    expect(axios.post).toHaveBeenCalledWith("http://api.test/api/user/register", {
      name: "Ann",
      email: "ann@example.com",
      password: "password1",
    });
  });

  it("shows the error message from the server and stays on the page", async () => {
    axios.post.mockRejectedValue(serverError(400, "User already exists"));
    const user = openApp("/register");
    await fillInAndSubmit(user);

    expect(await screen.findByText("User already exists")).toBeInTheDocument();
    expect(window.location.pathname).toBe("/register");
    expect(localStorage.getItem("activationToken")).toBeNull();
  });
});

describe("Verify", () => {
  it("sends a code that starts with zero unchanged, then opens the login page", async () => {
    localStorage.setItem("activationToken", "activation-abc");
    axios.post.mockResolvedValue({ data: { message: "User registered successfully" } });
    const user = openApp("/verify");
    await user.type(screen.getByLabelText("Code"), "012345");
    await user.click(screen.getByRole("button", { name: "Confirm" }));

    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
    // The quotes matter: as a number, 012345 would become 12345.
    expect(axios.post).toHaveBeenCalledWith("http://api.test/api/user/verify", {
      otp: "012345",
      activationToken: "activation-abc",
    });
  });

  it("links to the register page when the code has expired", async () => {
    localStorage.setItem("activationToken", "activation-abc");
    const message =
      "This code has expired or was already used. Please log in or register again.";
    axios.post.mockRejectedValue(serverError(400, message));
    const user = openApp("/verify");
    await user.type(screen.getByLabelText("Code"), "123456");
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    expect(await screen.findByText(message)).toBeInTheDocument();

    // Only in the page itself, because the footer has a link with this name too
    const page = within(screen.getByRole("main"));
    await user.click(page.getByRole("link", { name: "Create account" }));
    expect(await screen.findByRole("heading", { name: "Create account" })).toBeInTheDocument();
  });

  it("links to the register page when there is no activation token", async () => {
    const user = openApp("/verify");
    expect(screen.queryByLabelText("Code")).not.toBeInTheDocument();
    expect(screen.getByText(/no account is waiting to be confirmed/i)).toBeInTheDocument();

    // getByRole also fails if there is more than one such link. One is enough.
    const page = within(screen.getByRole("main"));
    await user.click(page.getByRole("link", { name: "Create account" }));
    expect(await screen.findByRole("heading", { name: "Create account" })).toBeInTheDocument();
  });
});

describe("Login", () => {
  async function fillInAndSubmit(user) {
    await user.type(screen.getByLabelText("Email"), "ann@example.com");
    await user.type(screen.getByLabelText("Password"), "password1");
    await user.click(screen.getByRole("button", { name: "Log in" }));
  }

  it("stores the token and shows Account in the header", async () => {
    axios.post.mockResolvedValue({
      data: { message: "Welcome back Ann", token: "login-token", user: ann },
    });
    const user = openApp("/login");
    await fillInAndSubmit(user);

    const header = within(screen.getByRole("banner"));
    expect(await header.findByRole("link", { name: "Account" })).toBeInTheDocument();
    expect(header.queryByRole("link", { name: "Log in" })).not.toBeInTheDocument();
    expect(localStorage.getItem("token")).toBe("login-token");
    expect(axios.post).toHaveBeenCalledWith("http://api.test/api/user/login", {
      email: "ann@example.com",
      password: "password1",
    });
  });

  it("shows the message for a wrong password", async () => {
    axios.post.mockRejectedValue(serverError(400, "Wrong password"));
    const user = openApp("/login");
    await fillInAndSubmit(user);

    expect(await screen.findByText("Wrong password")).toBeInTheDocument();
    expect(window.location.pathname).toBe("/login");
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("shows a helpful message when the server cannot be reached", async () => {
    axios.post.mockRejectedValue(networkError());
    const user = openApp("/login");
    await fillInAndSubmit(user);

    expect(await screen.findByText(/cannot reach the server/i)).toBeInTheDocument();
  });
});
