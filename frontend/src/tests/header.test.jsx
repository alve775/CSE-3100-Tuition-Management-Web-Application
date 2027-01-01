import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { adam, ann, answerGet, asUser, ivy, openApp } from "./helpers.jsx";

describe("Header", () => {
  it.each([
    ["a visitor", null, ["Courses", "About", "Log in"]],
    ["a student", ann, ["Courses", "My courses", "Classes", "About", "Account"]],
    ["an instructor", ivy, ["Courses", "My courses", "Classes", "Teach", "About", "Account"]],
    ["an admin", adam, ["Courses", "My courses", "Classes", "Teach", "People", "About", "Account"]],
  ])("has the right links for %s", async (_, person, expected) => {
    answerGet({ ...(person && asUser(person)), "/api/course/all": { courses: [] } });
    openApp("/courses");

    const nav = within(screen.getByRole("navigation", { name: "Main" }));
    // The last link appears when the login check is done.
    await nav.findByRole("link", { name: expected.at(-1) });
    expect(nav.getAllByRole("link").map((link) => link.textContent)).toEqual(expected);
  });
});
