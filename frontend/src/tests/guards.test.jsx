import { act, screen, within } from "@testing-library/react";
import axios from "axios";
import { describe, expect, it } from "vitest";
import { api } from "../api.js";
import { adam, ann, answerGet, asUser, ivy, openApp, serverError } from "./helpers.jsx";

const lesson = "/courses/c1/lessons/l1";
const noCourses = { "/api/course/all": { courses: [] } };
const address = () => window.location.pathname + window.location.search;

describe("Who may open a page", () => {
  it.each(["/account", "/my-courses", lesson, "/teach", "/teach/new", "/teach/c1", "/people"])(
    "%s sends a visitor to the login page",
    async (path) => {
      answerGet(noCourses);
      openApp(path);

      expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
      expect(address()).toBe("/login");
    }
  );

  it.each([
    ["Ann", "/teach", "instructors", ann],
    ["Ann", "/teach/new", "instructors", ann],
    ["Ann", "/teach/c1", "instructors", ann],
    ["Ann", "/people", "admins", ann],
    ["Ivy", "/people", "admins", ivy],
  ])("tells %s that %s is for %s", async (_, path, who, person) => {
    answerGet({ ...asUser(person), ...noCourses });
    openApp(path);

    expect(await screen.findByRole("heading", { name: `This page is for ${who}` })).toBeInTheDocument();
    const page = within(screen.getByRole("main"));
    expect(page.getByRole("link", { name: "Browse courses" })).toHaveAttribute("href", "/courses");
  });

  it.each([
    ["Ann", "/my-courses", ann],
    ["Ann", lesson, ann],
    ["Ivy", "/my-courses", ivy],
    ["Ivy", "/teach", ivy],
    ["Ivy", "/teach/new", ivy],
    ["Ivy", "/teach/c1", ivy],
    ["Adam", "/teach", adam],
    ["Adam", "/teach/new", adam],
    ["Adam", "/teach/c1", adam],
    ["Adam", "/people", adam],
  ])("lets %s open %s", async (_, path, person) => {
    answerGet({ ...asUser(person), ...noCourses });
    openApp(path);

    await screen.findByRole("link", { name: "Account" });
    expect(address()).toBe(path);
    expect(screen.queryByRole("heading", { name: /^This page/ })).not.toBeInTheDocument();
  });
});

describe("After logging in", () => {
  async function logIn(user) {
    axios.post.mockResolvedValue({
      data: { message: "Welcome back Ann", token: "new-token", user: ann },
    });
    await user.type(await screen.findByLabelText("Email"), "ann@example.com");
    await user.type(screen.getByLabelText("Password"), "password1");
    await user.click(screen.getByRole("button", { name: "Log in" }));
    await within(screen.getByRole("banner")).findByRole("link", { name: "Account" });
  }

  it("people come to the page they wanted, with its search part", async () => {
    answerGet(noCourses);
    const user = openApp("/my-courses?show=all");
    await logIn(user);

    expect(await screen.findByRole("heading", { name: "My courses" })).toBeInTheDocument();
    expect(address()).toBe("/my-courses?show=all");
  });

  it("people who came to the login page by themselves go home", async () => {
    answerGet(noCourses);
    const user = openApp("/login");
    await logIn(user);

    expect(address()).toBe("/");
  });

  it("an address in the URL of the login page is not used", async () => {
    answerGet(noCourses);
    const user = openApp("/login?from=/my-courses");
    await logIn(user);

    expect(address()).toBe("/");
  });

  it("the next person does not come to the page where somebody logged out", async () => {
    answerGet({ ...asUser(ivy), ...noCourses });
    const user = openApp("/account");
    await user.click(await screen.findByRole("button", { name: "Log out" }));
    await logIn(user);

    expect(address()).toBe("/");
  });

  it("people go on with their work, if the login ended in the middle of it", async () => {
    const message = "Your session has expired. Please log in again.";
    answerGet({ ...asUser(ann), ...noCourses });
    const user = openApp("/my-courses?show=all");
    await screen.findByRole("heading", { name: "My courses" });

    // Two requests at the same moment, and the message still shows only once.
    axios.get.mockRejectedValue(serverError(401, message));
    await act(() => Promise.allSettled([api.get("/api/my/courses"), api.get("/api/lecture/l1")]));

    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
    expect(screen.getAllByText(message)).toHaveLength(1);
    expect(localStorage.getItem("token")).toBeNull();

    answerGet(noCourses);
    await logIn(user);
    expect(await screen.findByRole("heading", { name: "My courses" })).toBeInTheDocument();
    expect(address()).toBe("/my-courses?show=all");
  });

  it("does not send a new student to the previous user's page after logout in another tab", async () => {
    answerGet({ ...asUser(ivy), ...noCourses, "/api/teach/courses": { courses: [] } });
    const user = openApp("/teach");
    await screen.findByRole("heading", { name: "Teach" });
    localStorage.removeItem("token");
    await act(async () => window.dispatchEvent(new StorageEvent("storage", { key: "token" })));
    await logIn(user);
    expect(address()).toBe("/");
  });
});

it("updates the account when another tab changes the login or logs out", async () => {
  answerGet({ ...asUser(ann), ...noCourses });
  openApp("/account");
  await screen.findByText(ann.email);

  answerGet({ ...noCourses, "/api/user/me": { user: ivy }, "/api/my/courses": { courses: [] } });
  localStorage.setItem("token", "ivy-token");
  await act(async () => window.dispatchEvent(new StorageEvent("storage", { key: "token" })));
  expect(screen.queryByText(ann.email)).not.toBeInTheDocument();
  expect(await screen.findByText(ivy.email)).toBeInTheDocument();

  localStorage.removeItem("token");
  await act(async () => window.dispatchEvent(new StorageEvent("storage", { key: "token" })));
  expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
  expect(screen.queryByText(ivy.email)).not.toBeInTheDocument();
});

it("a late 401 for an old token does not end the new login", async () => {
  answerGet({ ...asUser(ann), ...noCourses });
  openApp("/account");
  await screen.findByText("ann@example.com");

  let refuse;
  axios.get.mockImplementation(() => new Promise((_, reject) => (refuse = reject)));
  const request = api.get("/api/my/courses").catch(() => {});
  localStorage.setItem("token", "new-token");
  await act(async () => {
    refuse(serverError(401, "Your session has expired. Please log in again."));
    await request;
  });

  expect(localStorage.getItem("token")).toBe("new-token");
  expect(screen.getByRole("heading", { name: "Account" })).toBeInTheDocument();
});
