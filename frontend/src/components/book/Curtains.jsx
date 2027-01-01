import { useLayoutEffect, useRef } from "react";
import PropTypes from "prop-types";
import closedPicture from "../../assets/books/curtains-closed.webp";
import openPicture from "../../assets/books/curtains-open.webp";
import { drawOpening } from "./drawOpening.js";
import { useCurtains } from "./useCurtains.js";
import "./curtains.css";
import { playSound } from "../../librarySounds.js";

// The brass rod and the curtains in front of a shelf. Without an owner they are closed.
// For the person who just logged in they open, as soon as the books are ready.
const Curtains = ({ owner, ready }) => {
  const closed = useRef(null);
  const open = useRef(null);
  const canvas = useRef(null);
  const state = useCurtains(owner, ready, [closed, open]);

  useLayoutEffect(() => {
    if (state !== "opening") return undefined;
    playSound("curtain");
    return drawOpening(canvas.current, closed.current, open.current);
  }, [state]);

  return (
    <div className={`curtains curtains-${state}`} aria-hidden="true">
      <div className="curtain-rod" />
      {state === "opening" && <canvas ref={canvas} />}
      <img ref={closed} src={closedPicture} alt="" width="1800" height="1176" className="closed-curtains" />
      <img ref={open} src={openPicture} alt="" width="1800" height="1176" className="open-curtains" />
    </div>
  );
};

Curtains.propTypes = {
  owner: PropTypes.string,
  ready: PropTypes.bool.isRequired,
};

export default Curtains;
