import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import TurningBook from "../components/book/TurningBook.jsx";
import { deviceIs } from "./helpers.jsx";

const spreads = ["One", "Two", "Three"].map((title) => ({
  id: title,
  title,
  color: `color-of-${title}`,
  left: <p>{title} left</p>,
  right: <p>{title} right</p>,
}));

const next = () => screen.getByRole("button", { name: "Next page" });
const previous = () => screen.getByRole("button", { name: "Previous page" });
const sheet = () => document.querySelector(".turning-sheet");
const book = () => document.querySelector(".turning-book");
const edge = (side) => document.querySelector(`.page-edge-${side}`);
const title = () => document.querySelector(".turning-title").textContent;

// The pages that lie in the book, without the one that is turning.
const pages = () => [...document.querySelectorAll(".leaf")].map((leaf) => leaf.textContent);

// jsdom has no layout, and these tests need a book that is 1000 pixels wide.
function openBook(props) {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ left: 0, width: 1000 });
  render(<TurningBook spreads={spreads} {...props} />);
  return userEvent.setup();
}

const point = (x, y = 100) => ({ clientX: x, clientY: y, pointerId: 1, button: 0, isPrimary: true });

describe("TurningBook", () => {
  it("shows two pages, and the arrows turn them", async () => {
    deviceIs({ lessMotion: true });
    const user = openBook();
    expect(pages()).toEqual(["One left", "One right"]);
    expect(title()).toBe("One");
    expect(previous()).toBeDisabled();

    await user.click(next());
    expect(pages()).toEqual(["Two left", "Two right"]);
    expect(title()).toBe("Two");
    expect(previous()).toBeEnabled();

    await user.click(next());
    expect(pages()).toEqual(["Three left", "Three right"]);
    expect(next()).toBeDisabled();

    await user.click(previous());
    expect(pages()).toEqual(["Two left", "Two right"]);
    expect(sheet()).not.toBeInTheDocument();
  });

  it("starts at the spread it is given, and takes its colour", () => {
    openBook({ startAt: 2 });
    expect(pages()).toEqual(["Three left", "Three right"]);
    expect(book().style.getPropertyValue("--cloth")).toBe("color-of-Three");
  });

  it("says which spread is open, so that its content can be loaded", async () => {
    deviceIs({ lessMotion: true });
    const onOpen = vi.fn();
    const user = openBook({ onOpen });
    expect(onOpen).toHaveBeenLastCalledWith(0);

    await user.click(next());
    expect(onOpen).toHaveBeenLastCalledWith(1);
    expect(onOpen).toHaveBeenCalledTimes(2);
  });

  it("bends a page while it turns, and takes it away at the end", async () => {
    const user = openBook();
    await user.click(next());

    // The title is there at once. Below the page that turns lies the next right page already.
    expect(title()).toBe("Two");
    expect(pages()).toEqual(["One left", "Two right"]);
    expect(sheet()).toHaveAttribute("aria-hidden", "true");
    expect(sheet()).toHaveAttribute("inert");
    expect(sheet()).toHaveTextContent("One right");
    expect(sheet()).toHaveTextContent("Two left");

    await waitFor(() => expect(sheet()).not.toBeInTheDocument(), { timeout: 2500 });
    expect(pages()).toEqual(["Two left", "Two right"]);
  });

  it("stops a moving sheet when the reader jumps to another spread", async () => {
    const user = openBook({ heading: "Look inside" });
    await user.click(next());
    expect(sheet()).toBeInTheDocument();
    await user.selectOptions(screen.getByRole("combobox", { name: "Course index" }), "Three");
    expect(sheet()).not.toBeInTheDocument();
    expect(pages()).toEqual(["Three left", "Three right"]);
    expect(next()).toBeDisabled();
  });

  it("does not make a reader wait who goes on while a page still turns", async () => {
    const user = openBook();
    await user.click(next());
    await user.click(next());

    expect(title()).toBe("Three");
    expect(pages()).toEqual(["Two left", "Three right"]);
    await waitFor(() => expect(sheet()).not.toBeInTheDocument(), { timeout: 2500 });
    expect(pages()).toEqual(["Three left", "Three right"]);
  });

  it("turns the page back when the reader changes their mind", async () => {
    const user = openBook();
    await user.click(next());
    await user.click(previous());

    expect(title()).toBe("One");
    await waitFor(() => expect(sheet()).not.toBeInTheDocument(), { timeout: 2500 });
    expect(pages()).toEqual(["One left", "One right"]);
  });

  it("has no arrows when there is nothing to turn", () => {
    openBook({ spreads: spreads.slice(0, 1) });
    expect(pages()).toEqual(["One left", "One right"]);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(edge("next")).not.toBeInTheDocument();
  });

  it("stays inside the book when spreads disappear", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ left: 0, width: 1000 });
    const { rerender } = render(<TurningBook spreads={spreads} startAt={2} />);
    rerender(<TurningBook spreads={spreads.slice(0, 2)} startAt={2} />);
    expect(pages()).toEqual(["Two left", "Two right"]);
    expect(next()).toBeDisabled();
  });

  describe("on a phone", () => {
    it("shows one page at a time", async () => {
      deviceIs({ narrow: true, lessMotion: true });
      const user = openBook();
      expect(pages()).toEqual(["One left"]);

      await user.click(next());
      expect(pages()).toEqual(["One right"]);
      expect(title()).toBe("One, second page"); // only screen readers get the last two words
      await user.click(next());
      expect(pages()).toEqual(["Two left"]);
      expect(title()).toBe("Two");
    });

    it("also has arrows for a single spread", async () => {
      deviceIs({ narrow: true, lessMotion: true });
      const user = openBook({ spreads: spreads.slice(0, 1) });
      await user.click(next());
      expect(pages()).toEqual(["One right"]);
      expect(next()).toBeDisabled();
    });

    it("keeps the spread when the phone is turned", async () => {
      const turnDevice = deviceIs({ narrow: true, lessMotion: true });
      const user = openBook();
      await user.click(next());
      await user.click(next());
      await user.click(next());
      expect(pages()).toEqual(["Two right"]);

      act(() => turnDevice({ narrow: false, lessMotion: true }));
      expect(pages()).toEqual(["Two left", "Two right"]);
    });

    it("turns with a swipe, but not when somebody scrolls the site", async () => {
      deviceIs({ narrow: true });
      openBook();
      const finger = { pointerType: "touch" };

      fireEvent.pointerDown(book(), { ...point(800), ...finger });
      fireEvent.pointerMove(book(), { ...point(790, 160), ...finger });
      expect(sheet()).not.toBeInTheDocument();
      fireEvent.pointerUp(book(), { ...point(790, 160), ...finger });

      fireEvent.pointerDown(book(), { ...point(800), ...finger });
      fireEvent.pointerMove(book(), { ...point(600), ...finger });
      expect(sheet()).toBeInTheDocument();
      fireEvent.pointerMove(book(), { ...point(100), ...finger });
      fireEvent.pointerUp(book(), { ...point(100), ...finger });
      await waitFor(() => expect(pages()).toEqual(["One right"]), { timeout: 2500 });
    });

    it("turns with a flick that is over before React has drawn anything", async () => {
      deviceIs({ narrow: true });
      openBook();
      const finger = { pointerType: "touch" };
      act(() => {
        fireEvent.pointerDown(book(), { ...point(800), ...finger });
        fireEvent.pointerMove(book(), { ...point(700), ...finger });
        fireEvent.pointerUp(book(), { ...point(700), ...finger });
      });
      expect(title()).toBe("One, second page");
      await waitFor(() => expect(sheet()).not.toBeInTheDocument(), { timeout: 2500 });
      expect(pages()).toEqual(["One right"]);
    });

    it("lays the page back when the browser takes the finger away", async () => {
      deviceIs({ narrow: true });
      openBook();
      const finger = { pointerType: "touch" };
      fireEvent.pointerDown(book(), { ...point(800), ...finger });
      fireEvent.pointerMove(book(), { ...point(200), ...finger });
      expect(sheet()).toBeInTheDocument();
      fireEvent.pointerCancel(book(), { pointerId: 1, ...finger });
      await waitFor(() => expect(sheet()).not.toBeInTheDocument(), { timeout: 2500 });
      expect(pages()).toEqual(["One left"]);
    });

    it("turns at once with a swipe when somebody wants less movement", () => {
      deviceIs({ narrow: true, lessMotion: true });
      openBook();
      const finger = { pointerType: "touch" };
      fireEvent.pointerDown(book(), { ...point(800), ...finger });
      fireEvent.pointerMove(book(), { ...point(780), ...finger });
      expect(pages()).toEqual(["One left"]); // could still be a tap
      fireEvent.pointerMove(book(), { ...point(740), ...finger });
      expect(pages()).toEqual(["One right"]);
      expect(sheet()).not.toBeInTheDocument();

      // The rest of the same swipe does not turn another page.
      fireEvent.pointerMove(book(), { ...point(300), ...finger });
      fireEvent.pointerUp(book(), { ...point(300), ...finger });
      expect(pages()).toEqual(["One right"]);
    });

    it("does not turn before the first and after the last page", () => {
      deviceIs({ narrow: true });
      openBook();
      fireEvent.pointerDown(book(), { ...point(200), pointerType: "touch" });
      fireEvent.pointerMove(book(), { ...point(700), pointerType: "touch" });
      expect(sheet()).not.toBeInTheDocument();
    });
  });

  describe("with the mouse", () => {
    const mouse = { pointerType: "mouse" };
    const wait = (time) => act(() => new Promise((resolve) => setTimeout(resolve, time)));

    it("lifts the edge a little when the mouse is there, and lays it down again", async () => {
      openBook();
      fireEvent.pointerEnter(edge("next"), mouse);
      expect(sheet()).toBeInTheDocument();
      expect(title()).toBe("One");

      fireEvent.pointerLeave(edge("next"), mouse);
      await waitFor(() => expect(sheet()).not.toBeInTheDocument(), { timeout: 2500 });
      expect(pages()).toEqual(["One left", "One right"]);
    });

    it("does not lift anything when somebody wants less movement", () => {
      deviceIs({ lessMotion: true });
      openBook();
      fireEvent.pointerEnter(edge("next"), mouse);
      expect(sheet()).not.toBeInTheDocument();
    });

    it("turns the page with a click on its edge", async () => {
      openBook();
      fireEvent.pointerDown(edge("next"), { ...point(980), ...mouse });
      fireEvent.pointerUp(edge("next"), { ...point(980), ...mouse });
      expect(title()).toBe("Two");
      await waitFor(() => expect(pages()).toEqual(["Two left", "Two right"]), { timeout: 2500 });
    });

    it("follows the mouse, and lets go of the page on the side where it is", async () => {
      openBook();
      fireEvent.pointerDown(edge("next"), { ...point(980), ...mouse });
      fireEvent.pointerMove(book(), { ...point(900), ...mouse });
      expect(title()).toBe("One");
      await wait(200); // slow, so this is not a flick
      fireEvent.pointerMove(book(), { ...point(880), ...mouse });
      await wait(200);
      fireEvent.pointerUp(book(), { ...point(880), ...mouse });
      await waitFor(() => expect(sheet()).not.toBeInTheDocument(), { timeout: 2500 });
      expect(pages()).toEqual(["One left", "One right"]);

      fireEvent.pointerDown(edge("next"), { ...point(980), ...mouse });
      fireEvent.pointerMove(book(), { ...point(300), ...mouse });
      await wait(200);
      fireEvent.pointerMove(book(), { ...point(280), ...mouse });
      await wait(200);
      fireEvent.pointerUp(book(), { ...point(280), ...mouse });
      expect(title()).toBe("Two");
      await waitFor(() => expect(pages()).toEqual(["Two left", "Two right"]), { timeout: 2500 });
    });

    it("leaves the text alone, so that it can be selected and its links work", () => {
      openBook();
      fireEvent.pointerDown(screen.getByText("One right"), { ...point(700), ...mouse });
      fireEvent.pointerMove(book(), { ...point(300), ...mouse });
      expect(sheet()).not.toBeInTheDocument();
    });

    it("does not start to select text when somebody pulls a page", () => {
      openBook();
      const mayGoOn = fireEvent.mouseDown(edge("next"));
      expect(mayGoOn).toBe(false);
      expect(fireEvent.mouseDown(screen.getByText("One right"))).toBe(true);
    });

    it("has no edge to pull before the first and after the last page", () => {
      openBook({ startAt: 2 });
      expect(edge("next")).not.toBeInTheDocument();
      expect(edge("previous")).toBeInTheDocument();
    });
  });
});
