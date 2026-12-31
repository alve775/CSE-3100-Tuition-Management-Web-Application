import { useCallback, useEffect, useState } from "react";

// Each arrow moves half a shelf. The open curtains hang in front of both ends, so with a longer
// step some books would go from behind one curtain to behind the other.
const STEP = 0.5;
// Subpixel layout can leave scrollLeft a fraction away from 0 or the end.
const ROUNDING = 1.5;

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

// jsdom has no scrollTo, so fall back to setting scrollLeft directly.
function scrollToLeft(track, left, behavior) {
  if (typeof track.scrollTo === "function") {
    const instant = behavior === "smooth" && prefersReducedMotion();
    track.scrollTo({ left, behavior: instant ? "instant" : behavior });
  } else {
    track.scrollLeft = left;
  }
}

// Moves a book that gets the keyboard focus to the middle. The browser would leave it behind an
// open curtain, because it takes it for visible there. Returns a function that ends this.
function followFocus(track) {
  // The book that keeps the focus while the person is in another tab or window. When they return,
  // the browser focuses it again. That moves nothing, because they may have scrolled away from it.
  let kept = null;

  function leave({ target }) {
    kept = document.activeElement === target ? target : null;
  }

  function arrive({ target }) {
    const returned = target === kept;
    kept = null;
    // A click moves nothing either, or the book would slip away from under the pointer.
    if (returned || !target.matches(":focus-visible")) return;
    // Safari's own scroll to the book comes after this event and would stop ours, so wait a frame.
    requestAnimationFrame(() => target.scrollIntoView?.({ block: "nearest", inline: "center" }));
  }

  track.addEventListener("focusout", leave);
  track.addEventListener("focusin", arrive);
  return () => {
    track.removeEventListener("focusout", leave);
    track.removeEventListener("focusin", arrive);
  };
}

// Drives the arrow buttons for a horizontally scrollable shelf of books.
// Native scrolling still handles touch and trackpads.
export function useShelfScroll(resetKey) {
  const [track, setTrack] = useState(null);
  const trackRef = useCallback((node) => setTrack(node), []);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);

  const sync = useCallback(() => {
    if (!track) return;
    const max = track.scrollWidth - track.clientWidth;
    const left = track.scrollLeft;
    setCanGoBack(left > ROUNDING);
    setCanGoForward(max > ROUNDING && left < max - ROUNDING);
  }, [track]);

  useEffect(() => {
    if (!track) return undefined;

    sync();
    track.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(sync) : null;
    observer?.observe(track);

    return () => {
      track.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
      observer?.disconnect();
    };
  }, [track, sync]);

  useEffect(() => (track ? followFocus(track) : undefined), [track]);

  useEffect(() => {
    if (!track) return;
    scrollToLeft(track, 0, "instant");
    sync();
  }, [track, resetKey, sync]);

  const move = useCallback(
    (direction) => {
      if (!track) return;
      const max = Math.max(0, track.scrollWidth - track.clientWidth);
      const step = Math.max(1, Math.round(track.clientWidth * STEP));
      const current = track.scrollLeft;
      const target = Math.min(max, Math.max(0, current + direction * step));
      if (target === current) return;

      scrollToLeft(track, target, "smooth");
      sync();
    },
    [track, sync]
  );

  const goBack = useCallback(() => move(-1), [move]);
  const goForward = useCallback(() => move(1), [move]);

  return { trackRef, canGoBack, canGoForward, goBack, goForward };
}
