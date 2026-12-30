// For the onClick of a button that sends a form. Turning the button off while the server works
// does not always stop a double click: a fast server answers between the two clicks, and then
// the button works again. "detail" is the number of clicks that came quickly after each other.
export const ignoreSecondClick = (event) => {
  if (event.detail > 1) event.preventDefault();
};
