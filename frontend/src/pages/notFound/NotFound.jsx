import "./notFound.css";
import { Link } from "react-router-dom";

const NotFound = () => {
  return (
    <div className="not-found">
      <h2>404 - Page not found</h2>
      <p>The page you are looking for does not exist.</p>
      <Link to="/" className="common-btn">Go to Home</Link>
    </div>
  );
};

export default NotFound;
