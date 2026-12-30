import { useEffect } from "react";
import { siteName } from "./config.js";

// Sets the text in the browser tab, for example "Courses | Tuition".
export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | ${siteName}` : siteName;
  }, [title]);
}
