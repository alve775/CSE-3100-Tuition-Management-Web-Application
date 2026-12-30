import PropTypes from "prop-types";
import "../../components/form/form.css";
import "./auth.css";
import Endpaper from "./Endpaper.jsx";
import OpenBook from "../../components/book/OpenBook.jsx";
import { usePageTitle } from "../../usePageTitle.js";

// The frame of the log in, create account and confirm pages: the inside of a
// book cover, where people write their name.
const AuthPage = ({ title, children }) => {
  usePageTitle(title);

  return (
    <div className="container auth-page">
      <OpenBook
        left={<Endpaper />}
        right={
          <div className="auth-content">
            <h1>{title}</h1>
            {children}
          </div>
        }
      />
    </div>
  );
};

AuthPage.propTypes = {
  title: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
};

export default AuthPage;
