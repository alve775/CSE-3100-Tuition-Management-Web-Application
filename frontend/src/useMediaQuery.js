import { useCallback, useSyncExternalStore } from "react";

// Says if a media query matches, such as "(max-width: 760px)", and again when that changes.
// Use it only for what CSS cannot do.
export function useMediaQuery(query) {
  const listen = useCallback(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query]
  );
  return useSyncExternalStore(listen, () => window.matchMedia(query).matches);
}
