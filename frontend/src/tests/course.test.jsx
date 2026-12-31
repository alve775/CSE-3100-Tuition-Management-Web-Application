import { act, fireEvent, screen, within } from "@testing-library/react";
import axios from "axios";
import { describe, expect, it } from "vitest";
import {
  adam,
  algebra,
  ann,
  answerGet,
  asUser,
  ivy,
  networkError,
  openApp,
  physics,
  serverError,
} from "./helpers.jsx";

const answers = {
  "/api/course/all": { courses: [algebra, physics] },
  "/api/course/c1/lectures": {
    lectures: [
      { _id: "l1", title: "Numbers", description: "" },
      { _id: "l2", title: "Letters", description: "" },
    ],
  },
  "/api/course/c2/lectures": { lectures: [] },
};

// What the server says about somebody who takes Algebra and has finished these lessons
const taking = (...done) => ({
  "/api/my/courses": {
    courses: [{ course: "c1", lessons: 2, done, next: done.length === 1 ? "l2" : "l1" }],
  },
});

// The footer has a "Create account" link too, so look only at the page itself.
const page = () => within(screen.getByRole("main"));
const takeButton = () => page().findByRole("button", { name: "Take this course" });
const loggedIn = () => screen.findByRole("link", { name: "Account" });

describe("Course", () => {
  it("opens from the list and shows the course with its lessons in order", async () => {
    answerGet(answers);
    const user = openApp("/courses");
    await user.click(await screen.findByRole("link", { name: /Algebra/ }));

    expect(await screen.findByRole("heading", { name: "Algebra", level: 1 })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/courses/c1");
    expect(page().getByText("No payment is taken on this site.")).toBeInTheDocument();
    for (const text of ["Solve equations", "Teacher A", "12 weeks", "৳ 4,500"]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    await screen.findByText("Numbers");
    const lessons = screen.getAllByRole("listitem").map((item) => item.textContent);
    expect(lessons).toEqual(["Numbers", "Letters"]);

    await user.click(page().getByRole("link", { name: "All courses" }));
    expect(await screen.findByRole("heading", { name: "Courses" })).toBeInTheDocument();
  });

  it("shows how long each video is, and nothing if that is not known", async () => {
    const [numbers, letters] = answers["/api/course/c1/lectures"].lectures;
    answerGet({
      ...answers,
      "/api/course/c1/lectures": {
        lectures: [{ ...numbers, duration: 754 }, { ...letters, duration: null }],
      },
    });
    openApp("/courses/c1");
    await screen.findByText("Numbers");

    const [first, second] = screen.getAllByRole("listitem");
    expect(within(first).getByText("12:34")).toBeInTheDocument();
    expect(second).toHaveTextContent(/^Letters$/);
  });

  it("says so when a course has no lessons", async () => {
    answerGet(answers);
    openApp("/courses/c2");

    expect(await screen.findByText(/not listed yet/i)).toBeInTheDocument();
    expect(screen.getByText("Free")).toBeInTheDocument();
  });

  it("says so when the lessons cannot be loaded", async () => {
    answerGet({ ...answers, "/api/course/c1/lectures": serverError(500, "Oops") });
    openApp("/courses/c1");

    expect(await screen.findByRole("alert")).toHaveTextContent("The lessons could not be loaded");
  });

  it("removes a picture that cannot be loaded", async () => {
    answerGet(answers);
    openApp("/courses/c1");
    await screen.findByRole("heading", { name: "Algebra" });

    const picture = () => document.querySelector('img[src="http://api.test/uploads/algebra.png"]');
    expect(picture()).toBeInTheDocument();
    fireEvent.error(picture());
    expect(picture()).not.toBeInTheDocument();
  });

  it("says that an unknown course does not exist", async () => {
    answerGet(answers);
    openApp("/courses/nope");

    expect(await screen.findByRole("heading", { name: "There is no such course" })).toBeInTheDocument();
    expect(page().getByRole("link", { name: "Browse courses" })).toHaveAttribute("href", "/courses");
  });

  it("shows an error, and Try again opens the course", async () => {
    answerGet({ "/api/course/all": serverError(500, "Database is down") });
    const user = openApp("/courses/c1");
    expect(await screen.findByRole("alert")).toHaveTextContent("Database is down");

    answerGet(answers);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Algebra" })).toBeInTheDocument();
  });
});

describe("Joining a course", () => {
  it("leads a visitor to the login page, and then back to the course", async () => {
    answerGet({ ...answers, "/api/my/courses": { courses: [] } });
    axios.post.mockResolvedValue({
      data: { message: "Welcome back Ann", token: "new-token", user: ann },
    });
    const user = openApp("/courses/c1");

    await user.click(await page().findByRole("link", { name: "Log in to take this course" }));
    await user.type(await screen.findByLabelText("Email"), "ann@example.com");
    await user.type(screen.getByLabelText("Password"), "password1");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await takeButton()).toBeInTheDocument();
    expect(window.location.pathname).toBe("/courses/c1");
  });

  it("offers a visitor to create an account", async () => {
    answerGet(answers);
    openApp("/courses/c1");

    expect(await page().findByText(/New here\?/)).toBeInTheDocument();
    expect(page().getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/register");
    expect(page().queryByRole("button", { name: "Take this course" })).not.toBeInTheDocument();
  });

  it.each(["/api/user/me", "/api/my/courses"])("shows no button while %s is not answered", async (path) => {
    let reply;
    answerGet({ ...asUser(ann), ...answers });
    const answer = axios.get.getMockImplementation();
    axios.get.mockImplementation((url) =>
      url.endsWith(path) ? new Promise((resolve) => (reply = () => resolve(answer(url)))) : answer(url)
    );
    openApp("/courses/c1");
    await screen.findByText("Numbers");

    expect(page().queryByRole("button")).not.toBeInTheDocument();
    expect(page().queryByRole("link", { name: "Log in to take this course" })).not.toBeInTheDocument();
    await act(async () => reply());
    expect(await takeButton()).toBeInTheDocument();
  });

  it("sends one request for a double click, and then the focus is on Start", async () => {
    answerGet({ ...asUser(ann), ...answers });
    let reply;
    axios.post.mockReturnValue(new Promise((resolve) => (reply = resolve)));
    const user = openApp("/courses/c1");
    await user.dblClick(await takeButton());

    expect(page().getByRole("button", { name: "Please wait..." })).toBeDisabled();
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(axios.post.mock.lastCall[0]).toBe("http://api.test/api/course/c1/enroll");

    const course = { course: "c1", lessons: 2, done: [], next: "l1" };
    await act(async () => reply({ data: { message: "This course is now in My courses", course } }));
    const start = page().getByRole("link", { name: "Start" });
    expect(start).toHaveFocus();
    expect(start).toHaveAttribute("href", "/courses/c1/lessons/l1");
    expect(screen.getByText("This course is now in My courses")).toBeInTheDocument();
    expect(page().queryByRole("button")).not.toBeInTheDocument();
  });

  it("says why it did not work, and the button is there again with the focus", async () => {
    answerGet({ ...asUser(ann), ...answers });
    axios.post.mockRejectedValue(networkError());
    const user = openApp("/courses/c1");
    await user.click(await takeButton());

    expect(await screen.findByText(/cannot reach the server/i)).toBeInTheDocument();
    expect(await takeButton()).toBeEnabled();
    expect(await takeButton()).toHaveFocus();
  });

  it("keeps the focus in a course without lessons too", async () => {
    answerGet({ ...asUser(ann), ...answers });
    axios.post.mockResolvedValue({
      data: { message: "This course is now in My courses", course: { course: "c2", lessons: 0, done: [], next: null } },
    });
    const user = openApp("/courses/c2");
    await user.click(await takeButton());

    expect(await screen.findByText("You are taking this course. It has no lessons yet.")).toHaveFocus();
  });

  it("is possible when My courses could not be loaded", async () => {
    answerGet({ ...asUser(ann), ...answers, "/api/my/courses": serverError(500, "Oops") });
    openApp("/courses/c1");

    expect(await takeButton()).toBeEnabled();
  });

  it("says that nothing is paid here, but only where there is a price", async () => {
    answerGet({ ...asUser(ann), ...answers });
    const user = openApp("/courses/c1");
    await takeButton();
    expect(page().getByText("No payment is taken on this site.")).toBeInTheDocument();

    await user.click(page().getByRole("link", { name: "All courses" }));
    await user.click(await screen.findByRole("link", { name: /Physics/ }));
    await screen.findByRole("heading", { name: "Physics", level: 1 });
    await takeButton();
    expect(page().queryByText(/No payment/)).not.toBeInTheDocument();
  });
});

describe("Going on with a course", () => {
  it.each([
    ["Start", [], "l1", null],
    ["Continue", ["l1"], "l2", "1 of 2 lessons done"],
    ["Watch again", ["l1", "l2"], "l1", "You finished this course"],
  ])("%s, after finishing %j, leads to lesson %s", async (name, done, lesson, text) => {
    answerGet({ ...asUser(ann), ...answers, ...taking(...done) });
    openApp("/courses/c1");

    const link = await page().findByRole("link", { name });
    expect(link).toHaveAttribute("href", `/courses/c1/lessons/${lesson}`);
    if (text) expect(page().getByText(text)).toBeInTheDocument();
    expect(page().queryByText(/of 2 lessons done/)?.textContent ?? null).toBe(
      done.length === 1 ? text : null
    );
    expect(page().queryByRole("button", { name: "Take this course" })).not.toBeInTheDocument();
    expect(page().getByText("No payment is taken on this site.")).toBeInTheDocument();
  });

  it("links the lessons, and says which are done", async () => {
    answerGet({ ...asUser(ann), ...answers, ...taking("l1") });
    openApp("/courses/c1");

    const list = within(await page().findByRole("list"));
    const links = list.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/courses/c1/lessons/l1",
      "/courses/c1/lessons/l2",
    ]);
    expect(links[0]).toHaveAccessibleName(/^Numbers\W+done$/);
    expect(links[1]).toHaveAccessibleName("Letters");
  });

  it("does not link the lessons for somebody who may not watch them", async () => {
    answerGet({ ...asUser(ann), ...answers });
    openApp("/courses/c1");
    await takeButton();

    const list = within(await page().findByRole("list"));
    expect(list.queryByRole("link")).not.toBeInTheDocument();
  });
});

describe("Editing a course", () => {
  const openAs = (person, owner) => {
    answerGet({
      ...asUser(person),
      ...answers,
      "/api/course/all": { courses: [{ ...algebra, owner }] },
    });
    openApp("/courses/c1");
    return loggedIn();
  };

  it.each([
    ["the instructor who owns the course", ivy, "u2", { edit: true, take: false }],
    ["another instructor", ivy, "u3", { edit: false, take: true }],
    ["an admin", adam, "u2", { edit: true, take: true }],
    ["an admin who owns the course", adam, "u3", { edit: true, take: false }],
    ["an owner who is a student again", { ...ivy, role: "user" }, "u2", { edit: false, take: true }],
  ])("%s", async (_, person, owner, { edit, take }) => {
    await openAs(person, owner);
    if (take) await takeButton();
    if (edit) {
      const link = await page().findByRole("link", { name: "Edit this course" });
      expect(link).toHaveAttribute("href", "/teach/c1");
      // An editor may also watch the lessons.
      expect(await page().findByRole("link", { name: "Numbers" })).toBeInTheDocument();
    }

    expect(Boolean(page().queryByRole("link", { name: "Edit this course" }))).toBe(edit);
    expect(Boolean(page().queryByRole("button", { name: "Take this course" }))).toBe(take);
  });
});
