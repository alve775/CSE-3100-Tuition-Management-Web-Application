import { useCallback, useEffect, useState } from "react";

// Each arrow moves a little less than one viewport, so the book at the edge stays visible.
const OVERLAP = 0.2;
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

// Drives the arrow buttons for a horizontally scrollable shelf of books.
// Native scrolling still handles touch, trackpads and keyboard focus.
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

  useEffect(() => {
    if (!track) return;
    scrollToLeft(track, 0, "instant");
    sync();
  }, [track, resetKey, sync]);

  const move = useCallback(
    (direction) => {
      if (!track) return;
      const max = Math.max(0, track.scrollWidth - track.clientWidth);
      const step = Math.max(1, Math.round(track.clientWidth * (1 - OVERLAP)));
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
