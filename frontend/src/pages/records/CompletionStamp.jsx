import { useId } from "react";
import PropTypes from "prop-types";
import "./records.css";

// Physical rubber-ink library stamp. Uses an SVG turbulence filter (matching LibraryCard.jsx)
// so the stamped ink has organic micro-gaps like ink pressed onto paper or a bookplate slip.
const CompletionStamp = ({
  label = "Completed",
  detail = "",
  variant = "paper",
  className = "",
  decorative = true,
}) => {
  const filterId = useId();
  const classes = ["ink-stamp", `ink-stamp-${variant}`, className].filter(Boolean).join(" ");

  return (
    <span className={classes} aria-hidden={decorative ? "true" : undefined}>
      <svg className="ink-stamp-defs" aria-hidden="true" focusable="false">
        <filter id={filterId}>
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7" />
          <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 1.95" />
          <feComposite in="SourceGraphic" operator="in" />
        </filter>
      </svg>
      <span className="ink-stamp-mark" style={{ filter: `url("#${filterId}")` }}>
        <span className="ink-stamp-label">{label}</span>
        {detail && <span className="ink-stamp-detail">{detail}</span>}
      </span>
    </span>
  );
};

CompletionStamp.propTypes = {
  label: PropTypes.string,
  detail: PropTypes.string,
  variant: PropTypes.oneOf(["paper", "book"]),
  className: PropTypes.string,
  decorative: PropTypes.bool,
};

export default CompletionStamp;
