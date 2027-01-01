import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { adam, ann, answerGet, asUser, ivy, openApp } from "./helpers.jsx";

describe("Account page", () => {
  it("opens Teach from the explanatory text as well as the heading", async () => {
    answerGet({ ...asUser(ivy), "/api/course/all": { courses: [] }, "/api/teach/courses": { courses: [] } });
    const user = openApp("/account");
    const main = within(screen.getByRole("main"));
    const link = await main.findByRole("link", { name: "Teach" });
    expect(link).toHaveAccessibleDescription("Add courses and lesson videos");
    await user.click(main.getByText("Add courses and lesson videos"));
    expect(await main.findByRole("heading", { name: "Teach" })).toBeInTheDocument();
  });

  it.each([
    ["Student", ann, []],
    ["Instructor", ivy, ["/teach"]],
    ["Admin", adam, ["/teach", "/people"]],
  ])("shows the role %s and the pages for it", async (role, person, expected) => {
    answerGet({ ...asUser(person), "/api/course/all": { courses: [] } });
    openApp("/account");

    const page = within(screen.getByRole("main"));
    expect(await page.findByText(person.name)).toBeInTheDocument();
    expect(page.getByText(role)).toBeInTheDocument();
    const contents = within(page.getByRole("list")).getAllByRole("link");
    expect(contents.map((link) => link.getAttribute("href"))).toEqual([
      "/my-courses", "/passport", "/classes", ...expected, "/recovery",
    ]);

    expect(page.getByRole("link", { name: "Browse courses" })).toHaveAttribute("href", "/courses");
    expect(page.getByRole("button", { name: "Log out" })).toBeInTheDocument();
  });
});
