import { useId } from "react";
import PropTypes from "prop-types";

// Original SVG brass library reading lamp. Toggling pulls the chain and switches
// the reading desk between daylight light reading and warm lamp-lit dark reading.
const BrassLamp = ({ isDark, onToggle }) => {
  const uid = useId().replace(/:/g, "");
  const brassId = `lamp-brass-${uid}`;
  const shadeId = `lamp-shade-${uid}`;
  const bulbId = `lamp-bulb-${uid}`;

  return (
    <button
      type="button"
      className={`desk-lamp-toggle${isDark ? " is-lit" : ""}`}
      aria-pressed={isDark}
      onClick={onToggle}
      title={isDark ? "Switch brass lamp off for daylight reading" : "Switch brass lamp on for dark reading"}
    >
      <svg
        className="desk-lamp-svg"
        viewBox="0 0 92 68"
        width="68"
        height="50"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <linearGradient id={brassId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ead59c" />
            <stop offset="45%" stopColor="#b99043" />
            <stop offset="100%" stopColor="#6f5220" />
          </linearGradient>
          <linearGradient id={shadeId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={isDark ? "#335a46" : "#244335"} />
            <stop offset="65%" stopColor={isDark ? "#1e3d2e" : "#172d23"} />
            <stop offset="100%" stopColor="#0f2018" />
          </linearGradient>
          <radialGradient id={bulbId} cx="50%" cy="25%" r="75%">
            <stop offset="0%" stopColor="#fff7d6" stopOpacity="0.98" />
            <stop offset="55%" stopColor="#f3c569" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#f3c569" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Soft warm glow cast beneath the shade when the lamp is on */}
        {isDark && (
          <path
            className="desk-lamp-beam"
            d="M14 34 L54 34 L68 66 L2 66 Z"
            fill={`url(#${bulbId})`}
          />
        )}

        {/* Stepped weighted brass base */}
        <ellipse cx="64" cy="62" rx="18" ry="4" fill="#2b1e0e" opacity="0.28" />
        <path d="M49 60 C49 55 56 53 64 53 C72 53 79 55 79 60 Z" fill={`url(#${brassId})`} />
        <rect x="53" y="51" width="22" height="3.2" rx="1.5" fill={`url(#${brassId})`} />

        {/* Curved brass stem and articulated hinge */}
        <path
          d="M64 51 L64 26 C64 15 55 10 43 12 L37 15"
          fill="none"
          stroke={`url(#${brassId})`}
          strokeWidth="3.6"
          strokeLinecap="round"
        />
        <circle cx="64" cy="24" r="3" fill={`url(#${brassId})`} />
        <circle cx="38" cy="15" r="3.4" fill={`url(#${brassId})`} />

        {/* Pull chain and brass acorn finial */}
        <g className="desk-lamp-chain">
          <line
            x1="44"
            y1="32"
            x2="44"
            y2={isDark ? "47" : "43"}
            stroke="#d4b36a"
            strokeWidth="1.2"
            strokeDasharray="1.6 1.2"
          />
          <ellipse cx="44" cy={isDark ? "49.5" : "45.5"} rx="2.3" ry="3.1" fill={`url(#${brassId})`} />
        </g>

        {/* Warm bulb peeking beneath the shade */}
        <ellipse
          cx="34"
          cy="34"
          rx="14"
          ry="4.2"
          fill={isDark ? "#ffefc0" : "#564a38"}
          opacity={isDark ? "0.95" : "0.4"}
        />

        {/* Classic library banker's shade with brass rim */}
        <path
          d="M14 33 C16 19 25 14 35 14 C46 14 53 20 55 33 Z"
          fill={`url(#${shadeId})`}
          stroke={`url(#${brassId})`}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M18 27 C23 20 30 18 39 18"
          fill="none"
          stroke="#9bc7ae"
          strokeWidth="1.1"
          strokeLinecap="round"
          opacity={isDark ? "0.45" : "0.28"}
        />
        <line x1="13" y1="33" x2="56" y2="33" stroke={`url(#${brassId})`} strokeWidth="2.2" strokeLinecap="round" />
      </svg>

      <span className="desk-lamp-copy">
        <span className="desk-lamp-name">Brass reading lamp</span>
        <span className="desk-lamp-state">{isDark ? "Dark reading" : "Light reading"}</span>
      </span>
    </button>
  );
};

BrassLamp.propTypes = {
  isDark: PropTypes.bool.isRequired,
  onToggle: PropTypes.func.isRequired,
};

export default BrassLamp;
