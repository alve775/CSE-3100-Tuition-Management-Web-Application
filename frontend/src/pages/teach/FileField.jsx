import { useState } from "react";
import PropTypes from "prop-types";
import Field from "../../components/form/Field.jsx";

// A field to choose a file. It checks the file at once, before anything is sent.
//
// accept: what the window of the computer offers first
// check: gives back what is wrong with a file, see files.js
// children: stands between the label and the field, such as the file that is there now
const FileField = ({ label, hint, accept, check, required = false, children }) => {
  const [error, setError] = useState();

  const handleChange = ({ target }) => {
    const [file] = target.files;
    const problem = file && check(file);
    setError(problem);
    // A wrong file does not stay in the field, so it can never be sent.
    if (problem) target.value = "";
  };

  return (
    <Field label={label} hint={hint} error={error} announceError>
      {(field) => (
        <>
          {children}
          <input
            {...field}
            type="file"
            name="file"
            accept={accept}
            required={required}
            onChange={handleChange}
          />
        </>
      )}
    </Field>
  );
};

FileField.propTypes = {
  label: PropTypes.string.isRequired,
  hint: PropTypes.string.isRequired,
  accept: PropTypes.string.isRequired,
  check: PropTypes.func.isRequired,
  required: PropTypes.bool,
  children: PropTypes.node,
};

export default FileField;
