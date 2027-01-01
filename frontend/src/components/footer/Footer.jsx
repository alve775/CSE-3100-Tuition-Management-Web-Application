import "./footer.css";
import { useState } from "react";
import { setSound, soundEnabled } from "../../librarySounds.js";
import { Link } from "react-router-dom";
import { siteName } from "../../config.js";
import { UserData } from "../context/UserContext.jsx";

const Footer = () => {
  const [sound, setEnabled] = useState(soundEnabled);
  const { isAuth, loading } = UserData();

  return (
    <footer className="site-footer">
      <div className="container">
        <p className="site-name">{siteName}</p>
        <nav aria-label="Footer">
          <Link to="/courses">Courses</Link>
          <Link to="/about">About</Link>
          <Link to="/certificates">Verify certificate</Link>
          {!loading && !isAuth && <Link to="/register">Create account</Link>}
        </nav>
        <p className="credit">Made by Alve, {new Date().getFullYear()}</p>
        {typeof window.AudioContext === "function" && (
          <button className="sound-switch" type="button" aria-pressed={sound} onClick={() => {
            setSound(!sound);
            setEnabled(!sound);
          }}>
            Library sounds · {sound ? "On" : "Off"}
          </button>
        )}
      </div>
    </footer>
  );
};

export default Footer;
