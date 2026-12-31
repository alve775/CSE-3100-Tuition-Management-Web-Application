import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Curtains from "../components/book/Curtains.jsx";
import { movement, net, OPENING_TIME } from "../components/book/drawOpening.js";
import { closeCurtains } from "../components/book/useCurtains.js";

const state = () => document.querySelector(".curtains").className.replace("curtains curtains-", "");
const wait = (time) => act(() => vi.advanceTimersByTimeAsync(time));

describe("Curtains", () => {
  const { matchMedia } = window;

  beforeEach(() => {
    vi.useFakeTimers();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    window.matchMedia = matchMedia;
    delete HTMLImageElement.prototype.decode;
  });

  it("stay closed for a visitor", async () => {
    render(<Curtains ready />);
    await wait(10000);

    expect(state()).toBe("closed");
  });

  it("wait for the books, and then open", async () => {
    const { rerender } = render(<Curtains owner="u1" ready={false} />);
    await wait(10000);
    expect(state()).toBe("closed");

    rerender(<Curtains owner="u1" ready />);
    await wait(0);
    expect(state()).toBe("opening");
    await wait(OPENING_TIME - 1);
    expect(state()).toBe("opening");
    await wait(1);
    expect(state()).toBe("open");
  });

  it("are already open when the same person comes back", async () => {
    const { unmount } = render(<Curtains owner="u1" ready />);
    await wait(OPENING_TIME);
    unmount();

    render(<Curtains owner="u1" ready={false} />);
    expect(state()).toBe("open");
  });

  it.each([
    ["for the next person", () => {}, "u2"],
    ["after the next login", closeCurtains, "u1"],
    ["after a visitor has used the page", () => render(<Curtains ready />).unmount(), "u1"],
  ])("open again %s", async (_, between, owner) => {
    const { unmount } = render(<Curtains owner="u1" ready />);
    await wait(OPENING_TIME);
    unmount();
    between();

    render(<Curtains owner={owner} ready />);
    expect(state()).toBe("closed");
    await wait(0);
    expect(state()).toBe("opening");
  });

  it("close when nobody is logged in any more", async () => {
    const { rerender } = render(<Curtains owner="u1" ready />);
    await wait(OPENING_TIME);
    expect(state()).toBe("open");

    rerender(<Curtains ready />);
    expect(state()).toBe("closed");
  });

  it("are open at once for someone who wants less motion", async () => {
    window.matchMedia = (query) => ({ matches: query.includes("reduce") });
    render(<Curtains owner="u1" ready />);
    await wait(0);

    expect(state()).toBe("open");
  });

  it("do not hide the books when a picture is broken", async () => {
    HTMLImageElement.prototype.decode = () => Promise.reject(new Error("Broken picture"));
    render(<Curtains owner="u1" ready />);
    await wait(0);

    expect(state()).toBe("open");
  });

  it("do not hide the books for more than 1.5 seconds when a picture is slow", async () => {
    HTMLImageElement.prototype.decode = () => new Promise(() => {});
    render(<Curtains owner="u1" ready />);
    await wait(1499);
    expect(state()).toBe("closed");

    await wait(1);
    expect(state()).toBe("open");
  });
});

describe("The canvas", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it.each([
    ["the curtains are open", () => wait(OPENING_TIME)],
    ["somebody leaves the page", async (page) => page.unmount()],
  ])("shows the opening until %s, and then gives the graphics chip back", async (_, end) => {
    // jsdom has no WebGL. This one says yes to everything and counts what it is asked to do.
    const asked = {};
    const loseContext = vi.fn();
    const gl = new Proxy({}, {
      get: (_, name) => (asked[name] ??= vi.fn(() => (name === "getExtension" ? { loseContext } : true))),
    });
    vi.stubGlobal("WebGL2RenderingContext", class {});
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(gl);
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(1800);
    const drawings = () => asked.drawArrays.mock.calls.length;

    const page = render(<Curtains owner="u1" ready />);
    await wait(0);
    await wait(500);
    expect(document.querySelector("canvas[data-drawing]")).toBeInTheDocument();
    expect(drawings()).toBeGreaterThan(20);
    expect(loseContext).not.toHaveBeenCalled();

    await end(page);
    expect(document.querySelector("canvas")).not.toBeInTheDocument();
    expect(loseContext).toHaveBeenCalledTimes(1);
    const last = drawings();
    await wait(500);
    expect(drawings()).toBe(last);
  });
});

describe("The drawing of the opening", () => {
  const corners = (top, hem) => {
    const numbers = [...net(top, hem)];
    return Array.from({ length: numbers.length / 6 }, (_, i) => {
      const [x, y, closed, open, showOpen] = numbers.slice(i * 6, i * 6 + 6);
      return { x, y, closed, open, showOpen };
    });
  };

  it("starts as the closed picture and ends as the open one", () => {
    for (const corner of corners(0, 0)) {
      expect(corner.x).toBeCloseTo(corner.closed, 5);
      expect(corner.showOpen).toBe(0);
    }
    for (const corner of corners(1, 1)) {
      expect(corner.x).toBeCloseTo(corner.open, 5);
      expect(corner.showOpen).toBeCloseTo(1, 5);
    }
  });

  it("never pushes one fold over the next", () => {
    const at = movement();
    for (let time = 0; time <= OPENING_TIME; time += 20) {
      const all = corners(...at(time));
      for (let i = 0; i < all.length; i += 3) {
        const [a, b, c] = all.slice(i, i + 3);
        const [p, q] = a.y === b.y ? [a, b] : a.y === c.y ? [a, c] : [b, c];
        const sameOrder = (q.x - p.x) * (q.closed - p.closed);
        if (sameOrder < 0) expect.fail(`Two folds cross after ${time} ms, at height ${p.y}`);
      }
    }
  });

  it("is at rest when it ends", () => {
    const at = movement();
    const [top, hem] = at(OPENING_TIME);

    expect(top).toBe(1);
    expect(hem).toBeCloseTo(1, 2);
  });
});
