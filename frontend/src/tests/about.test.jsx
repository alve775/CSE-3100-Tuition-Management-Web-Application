import { screen, within } from "@testing-library/react";
import axios from "axios";
import { describe, expect, it } from "vitest";
import { openApp, serverError } from "./helpers.jsx";

describe("About page", () => {
  it("has a heading, and a link that opens the courses page", async () => {
    axios.get.mockResolvedValue({ data: { courses: [] } });
    const user = openApp("/about");
    const page = within(screen.getByRole("main"));

    expect(page.getByRole("heading", { level: 1, name: "About" })).toBeInTheDocument();

    await user.click(page.getByRole("link", { name: "Browse courses" }));
    expect(window.location.pathname).toBe("/courses");
  });

  it("still shows its text and link when the courses cannot be loaded", async () => {
    axios.get.mockRejectedValue(serverError(500, "Database is down"));
    openApp("/about");
    const page = within(screen.getByRole("main"));

    expect(await page.findByText(/high quality online courses/)).toBeInTheDocument();
    expect(page.getByRole("link", { name: "Browse courses" })).toBeInTheDocument();
    expect(page.queryByRole("alert")).not.toBeInTheDocument();
  });
});
