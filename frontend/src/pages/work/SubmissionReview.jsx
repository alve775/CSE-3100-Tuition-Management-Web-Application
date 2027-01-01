import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import toast from "react-hot-toast";
import { api, getErrorMessage, getFieldErrors, showError } from "../../api.js";
import Field from "../../components/form/Field.jsx";
import { formatDate } from "../../format.js";

const ReviewRow = ({ submission, maxScore, onReviewed }) => {
  const [score, setScore] = useState(submission.score == null ? "" : String(submission.score));
  const [feedback, setFeedback] = useState(submission.feedback ?? "");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const response = await api.put(`/api/work/submissions/${submission._id}/review`, {
        score: score.trim() === "" ? null : Number(score),
        feedback,
      });
      toast.success(response.message);
      onReviewed(response.submission);
    } catch (error) {
      setErrors(getFieldErrors(error));
      showError(error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="work-submission-item">
      <div className="work-card-head">
        <strong>{submission.student?.name ?? "Deleted user"}</strong>
        <span
          className={`work-badge ${
            submission.status === "reviewed" ? "work-badge-reviewed" : "work-badge-submitted"
          }`}
        >
          {submission.status === "reviewed" ? "Reviewed" : "Pending review"}
        </span>
      </div>
      <div className="work-meta">
        <span>Submitted {formatDate(submission.submittedAt)}</span>
        {submission.reviewedAt && <span>Reviewed {formatDate(submission.reviewedAt)}</span>}
      </div>

      <p className="work-submission-text">{submission.content}</p>

      <form className="form" onSubmit={handleSubmit} noValidate>
        <div className="form-row">
          <Field
            label={`Score (out of ${maxScore})`}
            hint="Leave blank for feedback only"
            error={errors.score}
          >
            {(field) => (
              <input
                {...field}
                type="number"
                min={0}
                max={maxScore}
                step="any"
                value={score}
                onChange={(event) => setScore(event.target.value)}
              />
            )}
          </Field>
        </div>

        <Field label="Feedback" error={errors.feedback}>
          {(field) => (
            <textarea
              {...field}
              value={feedback}
              onChange={(event) => setFeedback(event.target.value)}
              maxLength={5000}
              required
            />
          )}
        </Field>

        <div className="work-actions">
          <button type="submit" className="btn" disabled={saving}>
            {saving ? "Saving..." : "Save review"}
          </button>
        </div>
      </form>
    </div>
  );
};

ReviewRow.propTypes = {
  submission: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    content: PropTypes.string.isRequired,
    status: PropTypes.string.isRequired,
    score: PropTypes.number,
    feedback: PropTypes.string,
    submittedAt: PropTypes.string,
    reviewedAt: PropTypes.string,
    student: PropTypes.shape({
      name: PropTypes.string,
    }),
  }).isRequired,
  maxScore: PropTypes.number.isRequired,
  onReviewed: PropTypes.func.isRequired,
};

const SubmissionReview = ({ assignment, onReviewedCountChange }) => {
  const [submissions, setSubmissions] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setSubmissions(null);
    setError("");
    api
      .get(`/api/work/assignments/${assignment._id}/submissions`)
      .then((data) => {
        if (active) setSubmissions(data.submissions);
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err));
      });
    return () => {
      active = false;
    };
  }, [assignment._id]);

  const handleReviewed = (updated) => {
    setSubmissions((old) => {
      if (!old) return old;
      const next = old.map((item) => (item._id === updated._id ? updated : item));
      const reviewedCount = next.filter((item) => item.status === "reviewed").length;
      onReviewedCountChange(assignment._id, next.length, reviewedCount);
      return next;
    });
  };

  return (
    <div className="work-subpanel">
      <h4>Learner submissions</h4>
      {error ? (
        <p className="work-inline-error" role="alert">
          {error}
        </p>
      ) : !submissions ? (
        <p role="status" className="work-empty">
          Loading submissions...
        </p>
      ) : submissions.length === 0 ? (
        <p className="work-empty">No submissions yet.</p>
      ) : (
        submissions.map((submission) => (
          <ReviewRow
            key={submission._id}
            submission={submission}
            maxScore={assignment.maxScore}
            onReviewed={handleReviewed}
          />
        ))
      )}
    </div>
  );
};

SubmissionReview.propTypes = {
  assignment: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    maxScore: PropTypes.number.isRequired,
  }).isRequired,
  onReviewedCountChange: PropTypes.func.isRequired,
};

export default SubmissionReview;
