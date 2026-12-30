import { screen, within } from "@testing-library/react";
import axios from "axios";
import { describe, expect, it } from "vitest";
import { adam, algebra, ann, answerGet, asUser, ivy, openApp, physics, serverError } from "./helpers.jsx";

const shelf = () => within(screen.getByRole("region", { name: "Bookshelf" }));

describe("Home", () => {
  it("shows the courses, and the lessons of the first one", async () => {
    answerGet({
      "/api/course/all": { courses: [algebra, physics] },
      "/api/course/c1/lectures": { lectures: [{ _id: "l1", title: "Numbers", description: "" }] },
    });
    openApp("/");

    await screen.findByRole("heading", { name: "On the shelf now" });
    const cards = screen.getAllByRole("article");
    expect(within(cards[0]).getByRole("link", { name: /Algebra/ })).toHaveAttribute("href", "/courses/c1");
    expect(within(cards[1]).getByRole("link", { name: /Physics/ })).toHaveAttribute("href", "/courses/c2");
    expect(await screen.findByText("Numbers")).toBeInTheDocument();
  });

  it("prints the titles on the books of the shelf, and a click opens the course", async () => {
    answerGet({
      "/api/course/all": { courses: [algebra, physics] },
      "/api/course/c1/lectures": { lectures: [] },
      "/api/course/c2/lectures": { lectures: [] },
    });
    const user = openApp("/");
    await screen.findByRole("heading", { name: "On the shelf now" });

    await user.click(shelf().getByRole("link", { name: "Physics" }));
    expect(await screen.findByRole("heading", { name: "Physics", level: 1 })).toBeInTheDocument();
  });

  it("shows only the first 8 lessons", async () => {
    const lectures = Array.from({ length: 9 }, (_, i) => ({ _id: `l${i}`, title: `Lesson ${i + 1}` }));
    answerGet({ "/api/course/all": { courses: [algebra] }, "/api/course/c1/lectures": { lectures } });
    openApp("/");

    expect(await screen.findByText("Lesson 8")).toBeInTheDocument();
    expect(screen.queryByText("Lesson 9")).not.toBeInTheDocument();
  });

  it("survives a course that lacks some fields", async () => {
    answerGet({
      "/api/course/all": { courses: [{ _id: "c1" }] },
      "/api/course/c1/lectures": { lectures: [] },
    });
    openApp("/");

    await screen.findByRole("heading", { name: "On the shelf now" });
    expect(shelf().getByRole("link", { name: "Untitled" })).toBeInTheDocument();
  });

  it("keeps browsing available and retries a failed request", async () => {
    answerGet({ "/api/course/all": serverError(500, "Database is down") });
    const user = openApp("/");
    expect(await screen.findByRole("alert")).toHaveTextContent("Database is down");
    expect(screen.getByRole("link", { name: "Browse courses" })).toHaveAttribute("href", "/courses");
    expect(screen.queryByRole("heading", { name: "On the shelf now" })).not.toBeInTheDocument();
    answerGet({ "/api/course/all": { courses: [algebra] }, "/api/course/c1/lectures": { lectures: [] } });
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await shelf().findByRole("link", { name: "Algebra" })).toBeInTheDocument();
  });

  it.each([ivy, ann])("only shows the $role's courses throughout the home page", async (person) => {
    answerGet({
      ...asUser(person),
      "/api/course/all": { courses: [algebra, { ...physics, owner: ivy._id }] },
      "/api/my/courses": { courses: [{ course: person === ann ? "c2" : "c1", done: [] }] },
      "/api/teach/courses": { courses: [{ course: "c2" }] },
      "/api/course/c2/lectures": { lectures: [{ _id: "l1", title: "Motion" }] },
    });
    openApp("/");
    await screen.findByText("Motion");
    expect(shelf().getAllByRole("link")).toHaveLength(1);
    expect(shelf().getByRole("link", { name: "Physics" })).toHaveAttribute("href", "/courses/c2");
    expect(screen.queryByText("Algebra")).not.toBeInTheDocument();
    expect(axios.get.mock.calls.some(([url]) => url.endsWith("/c1/lectures"))).toBe(false);
  });

  it("offers a new instructor an empty shelf and keeps other courses in Browse courses", async () => {
    answerGet({
      ...asUser(ivy),
      "/api/course/all": { courses: [algebra] },
      "/api/teach/courses": { courses: [] },
    });
    const user = openApp("/");
    await screen.findByRole("heading", { name: "Your first book belongs here." });
    expect(shelf().queryAllByRole("link")).toHaveLength(0);
    expect(screen.queryByText("Algebra")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add a course" })).toHaveAttribute("href", "/teach/new");
    await user.click(screen.getByRole("link", { name: "Browse courses" }));
    expect(await screen.findByRole("link", { name: /Algebra/ })).toBeInTheDocument();
  });

  it("gives a student without enrollments a way to browse", async () => {
    answerGet({ ...asUser(ann), "/api/course/all": { courses: [physics] } });
    openApp("/");
    await screen.findByRole("heading", { name: "Your shelf is ready." });
    expect(screen.queryByText("Physics")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Add a course" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse courses" })).toHaveAttribute("href", "/courses");
  });

  it("includes every course on the admin shelf, even beyond the old nine slots", async () => {
    const courses = Array.from({ length: 12 }, (_, i) => ({ ...algebra, _id: `c${i}`, title: `Book ${i}` }));
    answerGet({ ...asUser(adam), "/api/course/all": { courses }, "/api/course/c0/lectures": { lectures: [] } });
    openApp("/");
    await screen.findByRole("heading", { name: "On the shelf now" });
    expect(shelf().getAllByRole("link")).toHaveLength(12);
    expect(shelf().getByRole("link", { name: "Book 11" })).toHaveAttribute("href", "/courses/c11");
  });
});
