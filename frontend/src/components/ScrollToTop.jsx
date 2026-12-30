import { useEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// React Router keeps the scroll position when the page changes. Start a new page at the top.
// "POP" is the Back or Forward button. The browser then goes to where the reader was.
const ScrollToTop = () => {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (navigationType !== "POP") window.scrollTo(0, 0);
  }, [pathname, navigationType]);

  return null;
};

export default ScrollToTop;
