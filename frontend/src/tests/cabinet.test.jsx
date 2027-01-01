import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Cabinet from "../pages/home/Cabinet.jsx";
import { algebra, deviceIs, physics } from "./helpers.jsx";

const web = { ...algebra, _id: "c3", title: "Web Development", category: "Programming", createdBy: "Teacher B" };
const data = { ...web, _id: "c4", title: "Data Structures", duration: 10, price: 4000 };
const courses = [algebra, web, physics, data];

// As many courses as you like, each with a subject of its own, or all with the same one
const many = (count, category) =>
  Array.from({ length: count }, (_, i) => ({
    ...algebra,
    _id: `m${i}`,
    title: `Course ${i + 1}`,
    category: category ?? `Subject ${i + 1}`,
  }));

function openCabinet(list = courses) {
  render(<Cabinet courses={list} />, { wrapper: MemoryRouter });
  return userEvent.setup();
}

const drawer = (name) => screen.getByRole("button", { name });
const cards = () => screen.queryAllByRole("link").map((link) => link.textContent);
const placeOf = (name) => {
  const { style } = drawer(name).closest(".drawer");
  return [style.getPropertyValue("--column"), style.getPropertyValue("--row")].map(Number);
};
// jsdom does not run transitions, so it also does not say when one is over.
const wait = (name) => fireEvent.transitionEnd(drawer(name).parentElement);

describe("Cabinet", () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn(); // jsdom has none
  });

  it("has one drawer for every subject, and the first one is open", () => {
    openCabinet();
    expect(screen.getByRole("heading", { name: "Look it up" })).toBeInTheDocument();
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual([
      "Maths",
      "Programming",
      "Science",
    ]);
    expect(drawer("Maths")).toHaveAttribute("aria-expanded", "true");
    expect(drawer("Programming")).toHaveAttribute("aria-expanded", "false");
    expect(cards()).toEqual(["Algebra"]);
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled(); // nobody has clicked yet
  });

  it("shows the courses of the drawer that somebody pulls open, and closes the other one", async () => {
    const user = openCabinet();
    await user.click(drawer("Programming"));

    expect(drawer("Programming")).toHaveAttribute("aria-expanded", "true");
    expect(drawer("Maths")).toHaveAttribute("aria-expanded", "false");
    const list = screen.getByRole("list", { name: "Programming" });
    expect(drawer("Programming")).toHaveAttribute("aria-controls", list.id);

    const [first, second] = within(list).getAllByRole("listitem");
    expect(within(first).getByRole("link", { name: "Web Development" })).toHaveAttribute("href", "/courses/c3");
    expect(first).toHaveTextContent("Teacher B");
    expect(first).toHaveTextContent("12 weeks");
    expect(first).toHaveTextContent("৳ 4,500");
    expect(second).toHaveTextContent("Data Structures");
    expect(cards()).toEqual(["Web Development", "Data Structures"]);
  });

  it("closes a drawer that is clicked again", async () => {
    const user = openCabinet();
    await user.click(drawer("Maths"));
    expect(drawer("Maths")).toHaveAttribute("aria-expanded", "false");
    expect(drawer("Maths")).not.toHaveAttribute("aria-controls");
    expect(cards()).toEqual([]);

    await user.click(drawer("Maths"));
    expect(cards()).toEqual(["Algebra"]);
  });

  it("keeps the outgoing cards for the return motion without leaving active links or duplicate IDs", async () => {
    const user = openCabinet();
    const outgoing = screen.getByRole("list", { name: "Maths" });
    await user.click(drawer("Programming"));
    expect(outgoing).toBeInTheDocument();
    expect(outgoing).toHaveAttribute("aria-hidden", "true");
    expect(outgoing).toHaveAttribute("inert");
    expect(outgoing).not.toHaveAttribute("id");
    expect(cards()).toEqual(["Web Development", "Data Structures"]);
    wait("Maths");
    expect(outgoing).not.toBeInTheDocument();
  });

  it("reverses the same cards if a drawer is reopened before it shuts", async () => {
    const user = openCabinet();
    const list = screen.getByRole("list", { name: "Maths" });
    await user.click(drawer("Maths"));
    expect(list).toHaveAttribute("inert");
    await user.click(drawer("Maths"));
    wait("Maths");
    expect(screen.getByRole("list", { name: "Maths" })).toBe(list);
    expect(list).not.toHaveAttribute("inert");
    expect(cards()).toEqual(["Algebra"]);
  });

  it("keeps the cards inside a drawer until it is really closed", async () => {
    const user = openCabinet();
    const inside = (name) => drawer(name).parentElement.querySelector(".drawer-inside");
    expect(inside("Maths")).toBeInTheDocument();
    expect(inside("Science")).not.toBeInTheDocument();

    await user.click(drawer("Science"));
    expect(inside("Maths")).toBeInTheDocument();
    expect(inside("Science")).toBeInTheDocument();
    wait("Maths");
    expect(inside("Maths")).not.toBeInTheDocument();
    wait("Science");
    expect(inside("Science")).toBeInTheDocument();
  });

  it("empties a drawer at once when somebody wants less movement, because nothing slides then", async () => {
    deviceIs({ lessMotion: true });
    const user = openCabinet();
    await user.click(drawer("Science"));
    expect(drawer("Maths").parentElement.querySelector(".drawer-inside")).not.toBeInTheDocument();
    expect(document.querySelectorAll(".index-cards")).toHaveLength(1);
  });

  it("brings the cards into view, because a low drawer can be far below them", async () => {
    const user = openCabinet();
    await user.click(drawer("Science"));
    const { mock } = Element.prototype.scrollIntoView;
    expect(mock.contexts).toEqual([screen.getByRole("list", { name: "Science" }).closest(".card-space")]);
    expect(mock.calls).toEqual([[{ block: "nearest", behavior: "smooth" }]]);
  });

  it("jumps there when somebody wants less movement", async () => {
    deviceIs({ lessMotion: true });
    const user = openCabinet();
    await user.click(drawer("Science"));
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ block: "nearest", behavior: "auto" });
  });

  it("shows 8 courses at most, and then leads to the rest", () => {
    openCabinet(many(9, "Arts & crafts"));
    expect(cards()).toHaveLength(9);
    expect(cards().at(7)).toBe("Course 8");
    expect(screen.getByRole("link", { name: "All 9 courses" })).toHaveAttribute(
      "href",
      "/courses?category=Arts%20%26%20crafts"
    );
  });

  it("has no such card for 8 courses", () => {
    openCabinet(many(8, "Arts & crafts"));
    expect(cards()).toHaveLength(8);
    expect(screen.queryByRole("link", { name: /All/ })).not.toBeInTheDocument();
  });

  it("has 6 drawers in a row on a computer, and more rows when there are more subjects", () => {
    openCabinet(many(14));
    expect(placeOf("Subject 1")).toEqual([0, 0]);
    expect(placeOf("Subject 6")).toEqual([5, 0]);
    expect(placeOf("Subject 7")).toEqual([0, 1]);
    expect(placeOf("Subject 14")).toEqual([1, 2]);
    // The picture has two rows. This is the third one.
    expect(document.querySelectorAll(".cabinet-row")).toHaveLength(1);
  });

  it("has 2 drawers in a row on a phone, also when it is turned", () => {
    const turnDevice = deviceIs({ narrow: true });
    openCabinet();
    expect(placeOf("Science")).toEqual([0, 1]);
    expect(document.querySelectorAll(".cabinet-row")).toHaveLength(0);

    act(() => turnDevice({ narrow: false }));
    expect(placeOf("Science")).toEqual([2, 0]);
  });

  it("survives a course without a teacher, a length and a price", () => {
    openCabinet([{ _id: "c9", title: "Bare", category: "Other", createdBy: "" }]);
    expect(screen.getByRole("list", { name: "Other" })).not.toHaveTextContent(/undefined|null|NaN/);
    expect(cards()).toEqual(["Bare"]);
  });
});
