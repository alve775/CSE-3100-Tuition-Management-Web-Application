import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { formatDate } from "../format.js";
import { adam, algebra, ann, answerGet, asUser, ivy, openApp } from "./helpers.jsx";

const joined = "2026-12-30T12:00:00.000Z";

const cardOf = async (heading) =>
  within((await screen.findByRole("heading", { name: heading })).closest("section"));
const blankCard = () => cardOf("Write your name on the card.");
const ownCard = () => cardOf("Your library card.");

describe("The library card on the home page", () => {
  beforeEach(() => {
    sessionStorage.clear();
    answerGet({ "/api/course/all": { courses: [algebra] } });
  });

  it("takes the name on the card along to the sign-up form", async () => {
    const user = openApp("/");
    const card = await blankCard();

    await user.type(card.getByLabelText("Name"), "Sadia Rahman");
    await user.click(card.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("heading", { name: "Create account" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/register");
    expect(screen.getByLabelText("Name")).toHaveValue("Sadia Rahman");
  });

  it("does the same with the Enter key", async () => {
    const user = openApp("/");
    const card = await blankCard();

    await user.type(card.getByLabelText("Name"), "Sadia{Enter}");

    expect(await screen.findByRole("heading", { name: "Create account" })).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Sadia");
  });

  it("leads to an empty sign-up form without a name", async () => {
    const user = openApp("/");
    const card = await blankCard();

    await user.click(card.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("heading", { name: "Create account" })).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("");
  });

  it("stamps the date of today while there is a name on it", async () => {
    const user = openApp("/");
    const card = await blankCard();
    const today = formatDate(new Date());
    expect(card.queryByText(today)).not.toBeInTheDocument();

    await user.type(card.getByLabelText("Name"), "Sadia");
    expect(card.getByText(today)).toBeInTheDocument();

    await user.clear(card.getByLabelText("Name"));
    await user.type(card.getByLabelText("Name"), "  ");
    expect(card.queryByText(today)).not.toBeInTheDocument();
  });

  it("has a way to log in for people who have a card already", async () => {
    openApp("/");
    expect((await blankCard()).getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
  });

  it("also ends the page when the library is empty", async () => {
    answerGet({ "/api/course/all": { courses: [] } });
    openApp("/");
    expect((await blankCard()).getByLabelText("Name")).toBeInTheDocument();
  });

  it.each([
    ["student", ann, "It opens the curtains on your shelf, and it remembers the lesson where you stopped."],
    ["instructor", ivy, "It opens the curtains on the courses you teach."],
    ["admin", adam, "It opens the curtains on the whole library."],
  ])("shows the own card of a logged-in %s", async (_, person, use) => {
    answerGet({
      ...asUser({ ...person, createdAt: joined }),
      "/api/course/all": { courses: [] },
    });
    openApp("/");
    const card = await ownCard();

    expect(card.getByText(person.name)).toBeInTheDocument();
    expect(card.getByText("Member since")).toBeInTheDocument();
    expect(card.getByText("30 Dec 2026")).toBeInTheDocument();
    expect(card.getByText(use)).toBeInTheDocument();
    expect(card.getByRole("link", { name: "Account" })).toHaveAttribute("href", "/account");
    expect(card.queryByRole("textbox")).not.toBeInTheDocument();
    expect(card.queryByRole("button")).not.toBeInTheDocument();
  });

  it("has no date for an account that does not tell when it was made", async () => {
    answerGet({ ...asUser(ann), "/api/course/all": { courses: [] } });
    openApp("/");
    const card = await ownCard();

    expect(card.getByText("Ann")).toBeInTheDocument();
    expect(card.queryByText("Member since")).not.toBeInTheDocument();
  });
});
