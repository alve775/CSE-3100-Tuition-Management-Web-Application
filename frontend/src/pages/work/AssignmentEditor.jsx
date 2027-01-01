import { useState } from "react";
import PropTypes from "prop-types";
import toast from "react-hot-toast";
import { api, getFieldErrors, showError } from "../../api.js";
import Field from "../../components/form/Field.jsx";

const toDateInput = (value) => {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toISOString().slice(0, 10);
};

const AssignmentEditor = ({ courseId, initialAssignment = null, onSaved, onCancel }) => {
  const [title, setTitle] = useState(initialAssignment?.title ?? "");
  const [instructions, setInstructions] = useState(initialAssignment?.instructions ?? "");
  const [maxScore, setMaxScore] = useState(String(initialAssignment?.maxScore ?? 100));
  const [dueDate, setDueDate] = useState(() => toDateInput(initialAssignment?.dueDate));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setErrors({});

    const payload = {
      title,
      instructions,
      maxScore,
      dueDate: dueDate || null,
    };

    try {
      const response = initialAssignment
        ? await api.put(`/api/work/assignments/${initialAssignment._id}`, payload)
        : await api.post(`/api/course/${courseId}/work/assignments`, payload);
      toast.success(response.message);
      onSaved(response.assignment, Boolean(initialAssignment));
    } catch (error) {
      setErrors(getFieldErrors(error));
      showError(error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="work-editor-panel">
      <h3>{initialAssignment ? "Edit assignment" : "New assignment"}</h3>
      <form className="form" onSubmit={handleSubmit} noValidate>
        <Field label="Assignment title" error={errors.title}>
          {(field) => (
            <input
              {...field}
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={200}
              required
            />
          )}
        </Field>

        <Field label="Instructions" error={errors.instructions}>
          {(field) => (
            <textarea
              {...field}
              value={instructions}
              onChange={(event) => setInstructions(event.target.value)}
              maxLength={10000}
              required
            />
          )}
        </Field>

        <div className="form-row">
          <Field label="Max score" hint="Between 1 and 1000" error={errors.maxScore}>
            {(field) => (
              <input
                {...field}
                type="number"
                min={1}
                max={1000}
                step={1}
                value={maxScore}
                onChange={(event) => setMaxScore(event.target.value)}
                required
              />
            )}
          </Field>

          <Field label="Due date (optional)" error={errors.dueDate}>
            {(field) => (
              <input
                {...field}
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
              />
            )}
          </Field>
        </div>

        <div className="work-actions">
          <button type="submit" className="btn" disabled={saving}>
            {saving ? "Saving..." : initialAssignment ? "Save assignment" : "Create assignment"}
          </button>
          <button type="button" className="btn btn-plain" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
};

AssignmentEditor.propTypes = {
  courseId: PropTypes.string.isRequired,
  initialAssignment: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
    instructions: PropTypes.string.isRequired,
    maxScore: PropTypes.number,
    dueDate: PropTypes.string,
  }),
  onSaved: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
};

export default AssignmentEditor;
