import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { drawPage } from "./drawPage.js";
import { edgeAt, progressAt, STRIPS } from "./pageShape.js";

const TURN_TIME = 900; // milliseconds for a whole turn
const LIFT = 0.19; // how far a page comes up below the mouse
const FLICK = 0.4; // pixels in a millisecond. A faster finger turns the page from anywhere.

const wantsLessMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// A page that lies still starts slowly. One that is on its way already only slows down.
const fromRest = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t);
const fromMoving = (t) => 1 - (1 - t) ** 3;

// Turns the pages of a book with "count" pages, of which "step" are open next to each other.
// Gives back:
//
// open: the number of the first open page. While a page turns, the one that will be open then.
// turn: the page that moves, or null. "low" is the first open page when it lies on the right.
// go: turns to the next page with 1, and to the one before with -1
// jumpTo: opens a page directly, even if another page is still turning
// canGo: says if there is one
// sheet: a ref for the element that moves, see drawPage.js
// bookEvents, edgeEvents: for the book, and for the strips at its sides that people can pull
export function usePageTurn({ count, step, startAt }) {
  const [settledAt, setSettledAt] = useState(startAt);
  // goal: the side to go to, 0 is right and 1 is left
  // held: "lifted" below the mouse, or "dragged". Otherwise the page moves to its goal.
  const [moving, setMoving] = useState(null);
  const progress = useRef(0);
  const size = useRef(null);
  const sheet = useRef(null);
  const pointer = useRef(null); // the finger or mouse button that is down on the book

  // There can be fewer pages than before, and a phone that is turned has room for two pages.
  const last = Math.max(0, count - step);
  const turn = moving && moving.low % step === 0 && moving.low + step <= last ? moving : null;
  const open = turn ? turn.low + turn.goal * step : Math.min(settledAt - (settledAt % step), last);

  const canGo = (direction) => open + direction * step >= 0 && open + direction * step <= last;

  const jumpTo = (page) => {
    pointer.current = null;
    setMoving(null);
    setSettledAt(page);
  };

  const go = (direction, held) => {
    if (!canGo(direction)) return;
    const to = open + direction * step;
    if (wantsLessMotion()) {
      setSettledAt(to);
      setMoving(null);
      return;
    }

    const low = Math.min(open, to);
    const newSide = direction === 1 ? 1 : 0;
    // If this very page is moving already, it goes on from where it is.
    if (turn?.low !== low) progress.current = 1 - newSide;
    setSettledAt(open);
    setMoving({ low, held, goal: held ? 1 - newSide : newSide });
  };

  // Before the browser paints, so that a new page never shows in a wrong place.
  useLayoutEffect(() => {
    if (!turn) return undefined;

    const { width } = sheet.current.getBoundingClientRect();
    size.current = { width, eye: step === 1 ? 0.5 : 0 };
    sheet.current.style.setProperty("--page", `${width}px`);
    // Whole pixels, and one more. Otherwise the page below shows between two strips.
    sheet.current.style.setProperty("--strip-width", `${Math.ceil(width / STRIPS) + 1}px`);
    drawPage(sheet.current, progress.current, size.current);
    if (turn.held === "dragged") return undefined;

    const from = progress.current;
    const to = turn.held === "lifted" ? Math.abs(turn.goal - LIFT) : turn.goal;
    const time = Math.max(250, TURN_TIME * Math.sqrt(Math.abs(to - from)));
    const ease = Math.abs(from - 0.5) > 0.3 ? fromRest : fromMoving;
    let start;
    let frame = requestAnimationFrame(function move(now) {
      start ??= now;
      const t = Math.min(1, (now - start) / time);
      progress.current = from + (to - from) * ease(t);
      drawPage(sheet.current, progress.current, size.current);

      if (t < 1) {
        frame = requestAnimationFrame(move);
      } else if (!turn.held) {
        setSettledAt(turn.low + turn.goal * step);
        setMoving(null);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [turn, step]);

  const letGo = (goal) => setMoving({ low: turn.low, goal });

  const bookEvents = {
    onPointerDown: ({ target, button, clientX, clientY, isPrimary, pointerId, pointerType, timeStamp }) => {
      const edge = Number(target.closest(".page-edge")?.dataset.direction ?? 0);
      const isMouse = pointerType === "mouse";
      // With a mouse, the text on the pages can be selected. Only the edges turn a page.
      if (!isPrimary || (isMouse && (!edge || button !== 0))) return;
      pointer.current = {
        pointerId, isMouse, edge, x: clientX, y: clientY, lastX: clientX, lastTime: timeStamp, speed: 0,
      };
    },

    onPointerMove: ({ clientX, clientY, currentTarget, pointerId, timeStamp }) => {
      const held = pointer.current;
      if (held?.pointerId !== pointerId) return;
      const way = clientX - held.x;

      if (!held.pulls) {
        const isScrolling = !held.isMouse && Math.abs(way) < Math.abs(clientY - held.y);
        const direction = held.isMouse ? held.edge : -Math.sign(way);
        const enough = wantsLessMotion() ? 40 : 6;
        if (Math.abs(way) < enough || isScrolling || !canGo(direction)) return;

        // Draws at once. A quick finger can be gone before React does it by itself.
        flushSync(() => go(direction, "dragged"));
        if (!sheet.current) {
          pointer.current = null; // without movement, the next page is open already
          return;
        }
        currentTarget.setPointerCapture?.(pointerId); // follows the pointer outside of the book too
        held.pulls = true;
        held.edgeAtStart = edgeAt(progress.current);
      }

      // A finger that is not on the edge covers half of the way. A phone has no room for more.
      const edge = held.edgeAtStart + (way / size.current.width) * (held.edge ? 1 : 2);
      progress.current = progressAt(edge);
      if (sheet.current) drawPage(sheet.current, progress.current, size.current);

      held.speed = (clientX - held.lastX) / Math.max(1, timeStamp - held.lastTime);
      held.lastX = clientX;
      held.lastTime = timeStamp;
    },

    onPointerUp: ({ pointerId, timeStamp }) => {
      const held = pointer.current;
      if (held?.pointerId !== pointerId) return;
      pointer.current = null;
      if (!held.pulls) {
        if (held.edge) go(held.edge); // a click on the edge
        return;
      }
      if (!turn) return;

      const speed = timeStamp - held.lastTime < 80 ? held.speed : 0;
      if (Math.abs(speed) > FLICK) {
        letGo(speed < 0 ? 1 : 0);
        return;
      }
      const side = turn.goal === 1 ? -1 : 1;
      const isFar = Math.abs(edgeAt(progress.current) - side) > 0.6;
      letGo(isFar ? 1 - turn.goal : turn.goal);
    },

    // The browser scrolls the site instead, or a call comes in.
    onPointerCancel: () => {
      pointer.current = null;
      if (turn?.held) letGo(turn.goal);
    },
  };

  const edgeEvents = (direction) => ({
    "data-direction": direction,
    onMouseDown: (event) => event.preventDefault(), // or the browser starts to select text
    onPointerEnter: ({ pointerType }) => {
      if (pointerType === "mouse" && !turn && !wantsLessMotion()) go(direction, "lifted");
    },
    onPointerLeave: () => {
      if (turn?.held === "lifted") letGo(turn.goal);
    },
  });

  return { open, turn, go, jumpTo, canGo, sheet, bookEvents, edgeEvents };
}
