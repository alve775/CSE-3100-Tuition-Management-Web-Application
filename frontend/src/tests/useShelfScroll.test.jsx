import { act, fireEvent, render, screen } from "@testing-library/react";
import PropTypes from "prop-types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useShelfScroll } from "../components/book/useShelfScroll.js";

// jsdom has no layout. Give every element the size the test currently asks for.
function setSize(element, clientWidth, scrollWidth) {
  element.__clientWidth = clientWidth;
  element.__scrollWidth = scrollWidth;
}

beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get() {
      return this.__clientWidth ?? 0;
    },
  });
  Object.defineProperty(HTMLElement.prototype, "scrollWidth", {
    configurable: true,
    get() {
      return this.__scrollWidth ?? 0;
    },
  });
});

afterEach(() => {
  delete HTMLElement.prototype.clientWidth;
  delete HTMLElement.prototype.scrollWidth;
  delete globalThis.ResizeObserver;
});

function TestShelf({ resetKey, size = [400, 1000], ...props }) {
  const shelf = useShelfScroll(resetKey);
  return (
    <div>
      <div
        ref={(node) => {
          shelf.trackRef(node);
          if (node && node.__scrollWidth === undefined) setSize(node, ...size);
        }}
        data-testid="track"
        {...props}
      />
      <button onClick={shelf.goBack} disabled={!shelf.canGoBack}>
        Back
      </button>
      <button onClick={shelf.goForward} disabled={!shelf.canGoForward}>
        Forward
      </button>
      <output data-testid="ends">{`${shelf.canGoBack ? "<" : "-"}${shelf.canGoForward ? ">" : "-"}`}</output>
    </div>
  );
}

TestShelf.propTypes = {
  resetKey: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  size: PropTypes.arrayOf(PropTypes.number),
};

const track = () => screen.getByTestId("track");
const ends = () => screen.getByTestId("ends").textContent;
const scrollToLeft = (left) => {
  track().scrollLeft = left;
  fireEvent.scroll(track());
};

describe("useShelfScroll", () => {
  it("shows the ends that exist on mount", () => {
    render(<TestShelf resetKey={1} />);
    expect(ends()).toBe("->");
    // No overflow: nothing to scroll either way.
    render(<TestShelf resetKey={1} size={[400, 400]} />);
    expect(screen.getAllByTestId("ends")[1]).toHaveTextContent("--");
  });

  it("updates the ends as the shelf scrolls, tolerating rounding", () => {
    render(<TestShelf resetKey={1} />);
    scrollToLeft(0.5);
    expect(ends()).toBe("->");
    scrollToLeft(320);
    expect(ends()).toBe("<>");
    scrollToLeft(598.4);
    expect(ends()).toBe("<>");
    // Within a pixel and a half of the end counts as the end.
    scrollToLeft(599);
    expect(ends()).toBe("<-");
    scrollToLeft(600);
    expect(ends()).toBe("<-");
  });

  it("moves half a shelf per click, so that no book stays behind the curtains", () => {
    render(<TestShelf resetKey={1} />);
    const forward = screen.getByRole("button", { name: "Forward" });
    const back = screen.getByRole("button", { name: "Back" });

    fireEvent.click(forward);
    expect(track().scrollLeft).toBe(200);
    expect(ends()).toBe("<>");

    // The last step is shorter when there is less shelf left.
    scrollToLeft(500);
    fireEvent.click(forward);
    expect(track().scrollLeft).toBe(600);
    expect(ends()).toBe("<-");
    expect(forward).toBeDisabled();

    fireEvent.click(back);
    expect(track().scrollLeft).toBe(400);
    expect(ends()).toBe("<>");
  });

  it("uses smooth scrolling, or jumps when reduced motion is requested", () => {
    render(<TestShelf resetKey={1} />);
    const element = track();
    element.scrollTo = vi.fn();

    fireEvent.click(screen.getByRole("button", { name: "Forward" }));
    expect(element.scrollTo).toHaveBeenLastCalledWith({ left: 200, behavior: "smooth" });

    const original = window.matchMedia;
    window.matchMedia = (query) => ({ matches: query.includes("reduce"), media: query });
    try {
      fireEvent.click(screen.getAllByRole("button", { name: "Forward" }).at(-1));
      expect(element.scrollTo).toHaveBeenLastCalledWith({ left: 200, behavior: "instant" });
    } finally {
      window.matchMedia = original;
    }
  });

  it("brings a book with the keyboard focus out from behind the curtains, but not a clicked one", async () => {
    render(
      <TestShelf resetKey={1}>
        <a href="/courses/c1">Algebra</a>
      </TestShelf>
    );
    const book = screen.getByRole("link", { name: "Algebra" });
    book.scrollIntoView = vi.fn();
    // jsdom can't tell the keyboard from a click here, so the test says which one it is.
    const focusVisible = vi.spyOn(book, "matches").mockReturnValue(false);
    const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

    fireEvent.focusIn(book);
    await nextFrame();
    expect(book.scrollIntoView).not.toHaveBeenCalled();

    focusVisible.mockReturnValue(true);
    fireEvent.focusIn(book);
    expect(focusVisible).toHaveBeenLastCalledWith(":focus-visible");
    await nextFrame();
    expect(book.scrollIntoView).toHaveBeenCalledWith({ block: "nearest", inline: "center" });
  });

  it("does not move the shelf when somebody returns from another tab", async () => {
    render(
      <TestShelf resetKey={1}>
        <a href="/courses/c1">Algebra</a>
      </TestShelf>
    );
    const book = screen.getByRole("link", { name: "Algebra" });
    vi.spyOn(book, "matches").mockReturnValue(true);
    const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

    act(() => book.focus());
    await nextFrame();
    book.scrollIntoView = vi.fn();

    // The browser says that the book loses the focus and gets it again, but it stays the active one.
    fireEvent.focusOut(book);
    fireEvent.focusIn(book);
    await nextFrame();
    expect(book.scrollIntoView).not.toHaveBeenCalled();

    // Going somewhere else on the page and coming back is a real move.
    act(() => screen.getByRole("button", { name: "Forward" }).focus());
    act(() => book.focus());
    await nextFrame();
    expect(book.scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it("returns to the start when resetKey changes", () => {
    const { rerender } = render(<TestShelf resetKey="a" />);
    scrollToLeft(600);
    expect(ends()).toBe("<-");

    rerender(<TestShelf resetKey="b" />);
    expect(track().scrollLeft).toBe(0);
    expect(ends()).toBe("->");

    // A new key with the same DOM still resets, even while sitting mid-shelf.
    scrollToLeft(320);
    rerender(<TestShelf resetKey="c" />);
    expect(track().scrollLeft).toBe(0);
  });

  it("recomputes when the window resizes or the shelf changes size", () => {
    let observerCallback;
    const observe = vi.fn();
    const disconnect = vi.fn();
    globalThis.ResizeObserver = class {
      constructor(callback) {
        observerCallback = callback;
      }
      observe = observe;
      disconnect = disconnect;
    };

    render(<TestShelf resetKey={1} />);
    expect(observe).toHaveBeenCalledWith(track());
    scrollToLeft(600);
    expect(ends()).toBe("<-");

    // More books arrive, so there is somewhere to go again.
    setSize(track(), 400, 1400);
    act(() => observerCallback());
    expect(ends()).toBe("<>");

    // The viewport narrows; the same scroll position is now at the end.
    setSize(track(), 800, 1400);
    fireEvent(window, new Event("resize"));
    expect(ends()).toBe("<-");
  });

  it("cleans up its listeners and observer on unmount", () => {
    const disconnect = vi.fn();
    const observers = [];
    globalThis.ResizeObserver = class {
      constructor(callback) {
        observers.push({ callback, observe: vi.fn(), disconnect });
      }
      observe = vi.fn();
      disconnect = disconnect;
    };
    const removeWindowListener = vi.spyOn(window, "removeEventListener");
    const addTrackListener = vi.spyOn(HTMLElement.prototype, "addEventListener");
    const removeTrackListener = vi.spyOn(HTMLElement.prototype, "removeEventListener");

    const { unmount } = render(<TestShelf resetKey={1} />);
    // React adds its own delegated scroll listener first; the hook adds its own last.
    const scrollHandlers = addTrackListener.mock.calls.filter(([type]) => type === "scroll").map(([, fn]) => fn);
    const scrollHandler = scrollHandlers.at(-1);
    expect(scrollHandler).toBeTypeOf("function");
    unmount();

    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(removeWindowListener).toHaveBeenCalledWith("resize", expect.any(Function));
    expect(removeTrackListener).toHaveBeenCalledWith("scroll", scrollHandler);
    expect(removeTrackListener).toHaveBeenCalledWith("focusin", expect.any(Function));
  });
});
