import { act, screen, waitFor, within } from "@testing-library/react";
import axios from "axios";
import { describe, expect, it } from "vitest";
import { algebra, ann, answerGet, asUser, openApp, physics, serverError } from "./helpers.jsx";

const chemistry = { ...algebra, _id: "c3", title: "Chemistry" };
const biology = { ...algebra, _id: "c4", title: "Biology" };

const started = { course: "c1", lessons: 8, done: ["l1", "l2", "l3"], next: "l4" };
const joined = { course: "c2", lessons: 1, done: [], next: "m1" };
const finished = { course: "c3", lessons: 2, done: ["n1", "n2"], next: "n1" };
const empty = { course: "c4", lessons: 0, done: [], next: null };

const answers = (...entries) => ({
  ...asUser(ann),
  "/api/course/all": { courses: [algebra, physics, chemistry, biology] },
  "/api/my/courses": { courses: entries },
});

const page = () => within(screen.getByRole("main"));
const books = () => page().getAllByRole("heading", { level: 2 }).map((title) => title.textContent);

describe("My courses", () => {
  it("finds a newly created course joined in another tab", async () => {
    answerGet({ ...answers(), "/api/course/all": { courses: [algebra] } });
    const user = openApp("/account");
    const link = await within(screen.getByRole("banner")).findByRole("link", { name: "My courses" });
    answerGet(answers(joined));
    await user.click(link);
    expect(await page().findByRole("link", { name: "Start: Physics" })).toBeInTheDocument();
  });

  it("shows every course with how far it is, the last joined first", async () => {
    answerGet(answers(finished, started, joined, empty));
    openApp("/my-courses");

    await page().findByRole("heading", { name: "Algebra" });
    expect(books()).toEqual(["Chemistry", "Algebra", "Physics", "Biology"]);
    expect(page().getByRole("link", { name: "Algebra" })).toHaveAttribute("href", "/courses/c1");
    for (const text of ["3 of 8 lessons done", "0 of 1 lesson done", "2 of 2 lessons done", "No lessons yet"]) {
      expect(page().getByText(text)).toBeInTheDocument();
    }
  });

  it("leads to the right lesson, with links that can be told apart", async () => {
    answerGet(answers(finished, started, joined, empty));
    openApp("/my-courses");

    const goOn = await page().findByRole("link", { name: "Continue: Algebra" });
    expect(goOn).toHaveTextContent(/^Continue$/);
    expect(goOn).toHaveAttribute("href", "/courses/c1/lessons/l4");
    expect(page().getByRole("link", { name: "Start: Physics" })).toHaveAttribute("href", "/courses/c2/lessons/m1");
    expect(page().getByRole("link", { name: "Watch again: Chemistry" })).toHaveAttribute("href", "/courses/c3/lessons/n1");
    expect(page().queryByRole("link", { name: /: Biology/ })).not.toBeInTheDocument();
  });

  it("has a ribbon only in the books that were started", async () => {
    answerGet(answers(finished, started, joined, empty));
    openApp("/my-courses");
    await page().findByRole("heading", { name: "Algebra" });

    const withRibbon = [...document.querySelectorAll(".book-ribbon")].map(
      (ribbon) => within(ribbon.closest("article")).getByRole("heading").textContent
    );
    expect(withRibbon).toEqual(["Chemistry", "Algebra"]);
  });

  it("says so when there are none", async () => {
    answerGet(answers());
    openApp("/my-courses");

    expect(await page().findByText("You are not taking a course yet.")).toBeInTheDocument();
    expect(page().getByRole("link", { name: "Browse courses" })).toHaveAttribute("href", "/courses");
  });

  it("skips a course that was deleted a moment ago", async () => {
    answerGet(answers({ ...started, course: "gone" }, joined));
    openApp("/my-courses");

    await page().findByRole("heading", { name: "Physics" });
    expect(books()).toEqual(["Physics"]);
  });

  it("says so when the only course was deleted", async () => {
    answerGet(answers({ ...started, course: "gone" }));
    openApp("/my-courses");

    expect(await page().findByText("You are not taking a course yet.")).toBeInTheDocument();
  });

  it.each(["/api/my/courses", "/api/course/all"])("says when %s fails, and Try again helps", async (path) => {
    answerGet({ ...answers(started), [path]: serverError(500, "Database is down") });
    const user = openApp("/my-courses");
    expect(await page().findByRole("alert")).toHaveTextContent("Database is down");
    expect(page().queryByText(/not taking a course/)).not.toBeInTheDocument();

    answerGet(answers(started));
    await user.click(page().getByRole("button", { name: "Try again" }));
    expect(await page().findByRole("heading", { name: "Algebra" })).toBeInTheDocument();
    expect(page().queryByRole("alert")).not.toBeInTheDocument();
  });

  it("asks again when somebody opens the page, and shows the old list until then", async () => {
    answerGet(answers(started));
    const user = openApp("/courses");
    const header = within(screen.getByRole("banner"));
    await user.click(await header.findByRole("link", { name: "My courses" }));
    await page().findByText("3 of 8 lessons done");
    await user.click(header.getByRole("link", { name: "Courses" }));
    await page().findByRole("heading", { name: "Courses" });

    let reply;
    axios.get.mockImplementation(() => new Promise((resolve) => (reply = resolve)));
    await user.click(header.getByRole("link", { name: "My courses" }));
    expect(await page().findByText("3 of 8 lessons done")).toBeInTheDocument();
    expect(page().queryByRole("status")).not.toBeInTheDocument();

    await waitFor(() => expect(reply).toBeDefined());
    await act(async () => reply({ data: { courses: [{ ...started, lessons: 9 }] } }));
    expect(page().getByText("3 of 9 lessons done")).toBeInTheDocument();
  });
});
