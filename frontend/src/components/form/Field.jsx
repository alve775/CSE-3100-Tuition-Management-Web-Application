import { useId } from "react";
import PropTypes from "prop-types";
import "./form.css";

// A field with its label, and below it a hint and what is wrong with it. For example:
//
//   <Field label="Title" hint="At most 200 letters" error={errors.title}>
//     {(field) => <input {...field} value={title} onChange={change} required />}
//   </Field>
//
// "field" connects them, so that a screen reader reads the hint and the error together
// with the field.
const Field = ({ label, hint, error, announceError = false, children }) => {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(" ");

  return (
    <div>
      <label htmlFor={id}>{label}</label>
      {children({
        id,
        // undefined leaves the attribute out
        "aria-describedby": describedBy || undefined,
        "aria-invalid": error ? true : undefined,
      })}
      {hint && <p id={hintId} className="form-hint">{hint}</p>}
      {error && <p id={errorId} className="form-error" role={announceError ? "alert" : undefined}>{error}</p>}
    </div>
  );
};

Field.propTypes = {
  label: PropTypes.string.isRequired,
  hint: PropTypes.node,
  error: PropTypes.string,
  announceError: PropTypes.bool,
  children: PropTypes.func.isRequired,
};

export default Field;
