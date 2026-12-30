import { Link } from "react-router-dom";
import "./notFound.css";
import OpenBook from "../../components/book/OpenBook.jsx";
import { usePageTitle } from "../../usePageTitle.js";

const NotFound = () => {
  usePageTitle("Page not found");

  return (
    <div className="container not-found">
      <OpenBook
        left={
          <>
            <h1>This page is missing</h1>
            <p>There is nothing at this address.</p>
            <Link to="/" className="btn">Go to the home page</Link>
          </>
        }
        // A blank page, with only its page number
        right={<p className="not-found-number">404</p>}
      />
    </div>
  );
};

export default NotFound;
