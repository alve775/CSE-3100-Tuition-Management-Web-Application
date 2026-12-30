import Message from "../../components/Message.jsx";
import { usePageTitle } from "../../usePageTitle.js";

// Stands in for a page whose own file could not be downloaded, see App.jsx.
const NotLoaded = () => {
  usePageTitle("Page not loaded");

  return (
    <Message title="This page could not be loaded" role="alert">
      <p>Please check your connection.</p>
      {/* The browser only asks for the file again when the whole site starts again. */}
      <button type="button" className="btn" onClick={() => window.location.reload()}>
        Try again
      </button>
    </Message>
  );
};

export default NotLoaded;
