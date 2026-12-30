import { useId, useLayoutEffect, useRef } from "react";
import PropTypes from "prop-types";
import "./confirmDialog.css";

// Asks before something that cannot be undone. The page decides when it is open:
// onConfirm and onCancel only tell the page what was chosen.
//
// children: what will happen, in plain words
// danger: makes it red, for deleting
// busy: the request is on its way, so nothing can be chosen
const ConfirmDialog = ({
  open,
  title,
  children,
  confirmLabel,
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}) => {
  const dialog = useRef(null);
  const cancelButton = useRef(null);
  const id = useId();

  // showModal() is more than the "open" attribute: the browser then keeps the focus inside,
  // closes on Esc and blocks the page behind. A layout effect runs before the browser
  // paints, so nobody sees the dialog without its text.
  useLayoutEffect(() => {
    if (!open) return;
    const element = dialog.current;
    element.showModal();
    // Enter should not delete anything by accident
    cancelButton.current.focus();
    return () => element.close();
  }, [open]);

  // The browser closed the dialog by itself, because of Esc. If the page closed it, then
  // "open" is already false here. The browser tells us a moment later, so if the dialog is
  // open again by now, this is old news. (StrictMode does that when a dialog starts open.)
  const handleClose = () => {
    if (!open || dialog.current.open) return;
    // Pressing Esc twice closes it even while it is busy. Bring it back then, because the
    // page still thinks that it is there.
    if (busy) dialog.current.showModal();
    else onCancel();
  };

  return (
    <dialog
      ref={dialog}
      className="confirm-dialog"
      style={{ "--cloth": danger ? "var(--ox)" : "var(--green)" }}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-text`}
      onCancel={(event) => busy && event.preventDefault()}
      onClose={handleClose}
    >
      <h2 id={`${id}-title`}>{title}</h2>
      <div id={`${id}-text`}>{children}</div>
      <div className="confirm-actions">
        <button
          type="button"
          className={danger ? "btn btn-danger" : "btn"}
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? "Please wait..." : confirmLabel}
        </button>
        <button
          ref={cancelButton}
          type="button"
          className="btn btn-plain"
          disabled={busy}
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </dialog>
  );
};

ConfirmDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  title: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
  confirmLabel: PropTypes.string.isRequired,
  danger: PropTypes.bool,
  busy: PropTypes.bool,
  onConfirm: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
};

export default ConfirmDialog;
