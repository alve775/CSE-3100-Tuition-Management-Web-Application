import { useCallback, useEffect, useState } from "react";

// Moves the focus after a button or a form has gone away, so that people who use the keyboard
// or a screen reader stay where they were.
//
//   const moveFocus = useMoveFocus(area);
//   moveFocus(() => title.current);
//
// It waits until React has changed the page, because the new place may not be there yet, or
// may still be disabled. "area" is a ref to the part of the page that this is about.
export function useMoveFocus(area) {
  const [move, setMove] = useState(null);

  useEffect(() => {
    if (!move) return;
    const { activeElement } = document;
    // They may type somewhere else by now, because an upload takes long. Do not disturb that.
    const isElsewhere = activeElement !== document.body && !area.current.contains(activeElement);
    if (!isElsewhere) move.find()?.focus();
  }, [move, area]);

  return useCallback((find) => setMove({ find }), []);
}
