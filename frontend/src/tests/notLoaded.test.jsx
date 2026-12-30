import { screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { adam, answerGet, asUser, openApp } from "./helpers.jsx";

// As if the connection was lost before the file of this page was downloaded
vi.mock("../pages/people/People.jsx", () => {
  throw new Error("Offline");
});

it("a page whose file cannot be downloaded says so, and the rest of the site still works", async () => {
  answerGet({ ...asUser(adam), "/api/course/all": { courses: [] } });
  const user = openApp("/people");

  expect(await screen.findByRole("alert")).toHaveTextContent("This page could not be loaded");
  await user.click(screen.getByRole("link", { name: "Teach" }));
  expect(await screen.findByRole("heading", { name: "Teach" })).toBeInTheDocument();
});
