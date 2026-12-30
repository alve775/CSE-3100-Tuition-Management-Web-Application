import { act, screen, within } from "@testing-library/react";
import axios from "axios";
import { describe, expect, it, vi } from "vitest";
import { algebra, answerGet, openApp, physics, serverError } from "./helpers.jsx";

describe("Home", () => {
  it("shows the courses, and the lessons of the first one", async () => {
    answerGet({
      "/api/course/all": { courses: [algebra, physics] },
      "/api/course/c1/lectures": { lectures: [{ _id: "l1", title: "Numbers", description: "" }] },
    });
    openApp("/");

    expect(await screen.findByRole("link", { name: /Physics/ })).toHaveAttribute("href", "/courses/c2");
    expect(screen.getByRole("link", { name: /Algebra/ })).toHaveAttribute("href", "/courses/c1");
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

    // The shelf is hidden from screen readers, so it cannot be found by its role.
    await user.click(within(document.querySelector(".shelf")).getByText("Physics"));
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

    expect(await screen.findByRole("link", { name: "Untitled" })).toBeInTheDocument();
  });

  it("still shows its heading and link when the courses cannot be loaded", async () => {
    answerGet({ "/api/course/all": serverError(500, "Database is down") });
    openApp("/");
    // Wait until the request has failed
    await vi.waitFor(() => expect(axios.get).toHaveBeenCalled());
    await act(() => Promise.allSettled(axios.get.mock.results.map((result) => result.value)));

    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse courses" })).toHaveAttribute("href", "/courses");
    expect(screen.queryByRole("heading", { name: "On the shelf now" })).not.toBeInTheDocument();
  });
});
