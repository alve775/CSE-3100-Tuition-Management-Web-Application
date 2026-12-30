import "./footer.css";
import { Link } from "react-router-dom";
import { siteName } from "../../config.js";
import { UserData } from "../context/UserContext.jsx";

const Footer = () => {
  const { isAuth, loading } = UserData();

  return (
    <footer className="site-footer">
      <div className="container">
        <p className="site-name">{siteName}</p>
        <nav aria-label="Footer">
          <Link to="/courses">Courses</Link>
          <Link to="/about">About</Link>
          {!loading && !isAuth && <Link to="/register">Create account</Link>}
        </nav>
        <p className="credit">Made by Alve, {new Date().getFullYear()}</p>
      </div>
    </footer>
  );
};

export default Footer;
