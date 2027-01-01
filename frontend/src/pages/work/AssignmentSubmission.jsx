import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import toast from "react-hot-toast";
import { api, getFieldErrors, showError } from "../../api.js";
import Field from "../../components/form/Field.jsx";
import { formatDate } from "../../format.js";

const AssignmentSubmission = ({ assignment, onSubmitted }) => {
  const existing = assignment.mySubmission;
  const [content, setContent] = useState(existing?.content ?? "");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setContent(existing?.content ?? "");
  }, [existing?.content, assignment._id]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const response = await api.put(`/api/work/assignments/${assignment._id}/submission`, {
        content,
      });
      toast.success(response.message);
      onSubmitted(assignment._id, response.submission);
    } catch (error) {
      setErrors(getFieldErrors(error));
      showError(error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ marginTop: 16 }}>
      {existing?.status === "reviewed" && (
        <div className="work-feedback-box" role="region" aria-label="Teacher feedback">
          <p>
            <strong>Teacher review</strong>
            {existing.score != null && (
              <span>
                {" "}
                · Score: {existing.score} / {assignment.maxScore}
              </span>
            )}
            {existing.reviewer?.name && <span> · Reviewed by {existing.reviewer.name}</span>}
            {existing.reviewedAt && <span> · {formatDate(existing.reviewedAt)}</span>}
          </p>
          <p className="work-body" style={{ marginTop: 8 }}>
            {existing.feedback}
          </p>
        </div>
      )}

      <form className="form" style={{ marginTop: 18 }} onSubmit={handleSubmit} noValidate>
        <Field
          label="Your response"
          hint={
            existing?.status === "reviewed"
              ? "Updating your response submits it again for a fresh review."
              : existing
                ? `Last submitted on ${formatDate(existing.submittedAt)}.`
                : "Write your answer in plain text."
          }
          error={errors.content}
        >
          {(field) => (
            <textarea
              {...field}
              value={content}
              onChange={(event) => setContent(event.target.value)}
              maxLength={20000}
              required
            />
          )}
        </Field>

        <div className="work-actions">
          <button type="submit" className="btn" disabled={saving}>
            {saving ? "Submitting..." : existing ? "Update submission" : "Submit assignment"}
          </button>
        </div>
      </form>
    </div>
  );
};

AssignmentSubmission.propTypes = {
  assignment: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    maxScore: PropTypes.number.isRequired,
    mySubmission: PropTypes.shape({
      _id: PropTypes.string,
      content: PropTypes.string,
      status: PropTypes.string,
      score: PropTypes.number,
      feedback: PropTypes.string,
      submittedAt: PropTypes.string,
      reviewedAt: PropTypes.string,
      reviewer: PropTypes.shape({
        name: PropTypes.string,
      }),
    }),
  }).isRequired,
  onSubmitted: PropTypes.func.isRequired,
};

export default AssignmentSubmission;
