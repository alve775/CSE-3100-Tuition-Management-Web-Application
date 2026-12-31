import { useEffect, useLayoutEffect, useState } from "react";
import { OPENING_TIME } from "./drawOpening.js";

// Whose curtains are open in this tab. They open once after a login, and not again each time
// that person comes back to the home page.
const KEY = "curtains-open-for";

// Books matter more than curtains, so a slow connection never hides them for longer than this.
const LONGEST_WAIT = 1500;

// The next time the shelf is on the page, its curtains open again.
export const closeCurtains = () => sessionStorage.removeItem(KEY);

const wantsLessMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Says if the curtains are "closed", "opening" or "open". They stay closed without an owner.
// ready: the books are on the shelf. pictures: refs to the pictures needed for the opening.
export function useCurtains(owner, ready, pictures) {
  const [state, setState] = useState(() =>
    owner && sessionStorage.getItem(KEY) === owner ? "open" : "closed"
  );
  const [closedPicture, openPicture] = pictures;

  // A visitor, or somebody whose login has just ended.
  useLayoutEffect(() => {
    if (owner) return;
    closeCurtains();
    setState("closed");
  }, [owner]);

  useEffect(() => {
    if (!owner || !ready || state !== "closed") return undefined;

    let left = false;
    const next = (value) => !left && setState(value);
    const timer = setTimeout(() => next("open"), LONGEST_WAIT);
    Promise.all([closedPicture, openPicture].map((picture) => picture.current.decode?.()))
      .then(() => next(wantsLessMotion() ? "open" : "opening"))
      .catch(() => next("open"));

    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, [owner, ready, state, closedPicture, openPicture]);

  useEffect(() => {
    if (!owner || state === "closed") return undefined;
    sessionStorage.setItem(KEY, owner);
    if (state === "open") return undefined;

    const timer = setTimeout(() => setState("open"), OPENING_TIME);
    return () => clearTimeout(timer);
  }, [owner, state]);

  return state;
}
