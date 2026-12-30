import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { algebra, answerGet, openApp, physics, serverError } from "./helpers.jsx";

describe("Courses", () => {
  it("shows every course with its length and price, and links to its page", async () => {
    answerGet({ "/api/course/all": { courses: [algebra, physics] } });
    openApp("/courses");

    const first = within(await screen.findByRole("link", { name: /Algebra/ }));
    expect(first.getByText("12 weeks")).toBeInTheDocument();
    expect(first.getByText("৳ 4,500")).toBeInTheDocument();

    const link = screen.getByRole("link", { name: /Physics/ });
    expect(link).toHaveAttribute("href", "/courses/c2");
    expect(within(link).getByText("1 week")).toBeInTheDocument();
    // Zero is a real price, so it must not be left out.
    expect(within(link).getByText("Free")).toBeInTheDocument();
  });

  it("says so when there are no courses", async () => {
    answerGet({ "/api/course/all": { courses: [] } });
    openApp("/courses");

    expect(await screen.findByText(/no courses yet/i)).toBeInTheDocument();
  });

  it("shows an error, and Try again loads the courses", async () => {
    answerGet({ "/api/course/all": serverError(500, "Database is down") });
    const user = openApp("/courses");
    expect(await screen.findByRole("alert")).toHaveTextContent("Database is down");

    answerGet({ "/api/course/all": { courses: [algebra] } });
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("heading", { name: "Algebra" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("filters by category, and All shows every course again", async () => {
    answerGet({ "/api/course/all": { courses: [algebra, physics] } });
    const user = openApp("/courses");

    await user.click(await screen.findByRole("button", { name: "Science" }));
    expect(screen.getByRole("heading", { name: "Physics" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Algebra" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Science" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "false");

    await user.click(screen.getByRole("button", { name: "All" }));
    expect(screen.getByRole("heading", { name: "Algebra" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Physics" })).toBeInTheDocument();
  });

  it("keeps the chosen category in the URL, also after visiting a course", async () => {
    answerGet({
      "/api/course/all": { courses: [algebra, physics] },
      "/api/course/c2/lectures": { lectures: [] },
    });
    const user = openApp("/courses?category=Science");

    await user.click(await screen.findByRole("link", { name: /Physics/ }));
    await user.click(await screen.findByRole("link", { name: "All courses" }));

    expect(await screen.findByRole("heading", { name: "Physics" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Algebra" })).not.toBeInTheDocument();
    expect(window.location.search).toBe("?category=Science");
  });

  it("has no filter when all courses are in one category", async () => {
    answerGet({ "/api/course/all": { courses: [algebra] } });
    openApp("/courses");

    await screen.findByRole("heading", { name: "Algebra" });
    expect(screen.queryByRole("button", { name: "All" })).not.toBeInTheDocument();
  });
});
