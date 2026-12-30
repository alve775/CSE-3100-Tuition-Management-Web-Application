import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { algebra, ann, answerGet, openApp, physics, serverError } from "./helpers.jsx";

const answers = {
  "/api/course/all": { courses: [algebra, physics] },
  "/api/course/c1/lectures": {
    lectures: [
      { _id: "l1", title: "Numbers", description: "" },
      { _id: "l2", title: "Letters", description: "" },
    ],
  },
  "/api/course/c2/lectures": { lectures: [] },
  "/api/user/me": { user: ann },
};

// The footer has a "Create account" link too, so look only at the page itself.
const page = () => within(screen.getByRole("main"));

describe("Course", () => {
  it("opens from the list and shows the course with its lessons in order", async () => {
    answerGet(answers);
    const user = openApp("/courses");
    await user.click(await screen.findByRole("link", { name: /Algebra/ }));

    expect(await screen.findByRole("heading", { name: "Algebra", level: 1 })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/courses/c1");
    for (const text of ["Solve equations", "Teacher A", "12 weeks", "৳ 4,500"]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    await screen.findByText("Numbers");
    const lessons = screen.getAllByRole("listitem").map((item) => item.textContent);
    expect(lessons).toEqual(["Numbers", "Letters"]);

    await user.click(page().getByRole("link", { name: "All courses" }));
    expect(await screen.findByRole("heading", { name: "Courses" })).toBeInTheDocument();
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

  it("offers a logged-out visitor to create an account", async () => {
    answerGet(answers);
    openApp("/courses/c1");

    await screen.findByRole("heading", { name: "Algebra" });
    expect(page().getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/register");
  });

  it("does not offer that to a logged-in reader", async () => {
    localStorage.setItem("token", "saved-token");
    answerGet(answers);
    openApp("/courses/c1");

    await screen.findByRole("heading", { name: "Algebra" });
    await screen.findByRole("link", { name: "Account" });
    expect(page().queryByRole("link", { name: "Create account" })).not.toBeInTheDocument();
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
