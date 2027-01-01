import { useState } from "react";
import PropTypes from "prop-types";
import toast from "react-hot-toast";
import { api, showError } from "../../api.js";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import { formatDate } from "../../format.js";
import AssignmentEditor from "./AssignmentEditor.jsx";
import AssignmentSubmission from "./AssignmentSubmission.jsx";
import SubmissionReview from "./SubmissionReview.jsx";

const statusBadgeFor = (submission) => {
  if (!submission) return { label: "Not submitted", className: "work-badge" };
  if (submission.status === "reviewed") {
    return { label: "Reviewed", className: "work-badge work-badge-reviewed" };
  }
  return { label: "Submitted", className: "work-badge work-badge-submitted" };
};

const AssignmentSection = ({ courseId, assignments, canEdit, isTaker, onChangeAssignments }) => {
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [reviewingId, setReviewingId] = useState(null);
  const [submittingId, setSubmittingId] = useState(null);
  const [deletingAssignment, setDeletingAssignment] = useState(null);
  const [busyDelete, setBusyDelete] = useState(false);

  const handleSaved = (saved, isUpdate) => {
    if (isUpdate) {
      onChangeAssignments((old) =>
        old.map((item) => (item._id === saved._id ? { ...item, ...saved } : item))
      );
      setEditingId(null);
    } else {
      onChangeAssignments((old) => [...old, saved]);
      setCreating(false);
    }
  };

  const handleSubmitted = (assignmentId, submission) => {
    onChangeAssignments((old) =>
      old.map((item) => (item._id === assignmentId ? { ...item, mySubmission: submission } : item))
    );
  };

  const handleReviewedCountChange = (assignmentId, submissionsCount, reviewedCount) => {
    onChangeAssignments((old) =>
      old.map((item) =>
        item._id === assignmentId ? { ...item, submissionsCount, reviewedCount } : item
      )
    );
  };

  const confirmDelete = async () => {
    if (!deletingAssignment) return;
    setBusyDelete(true);
    try {
      const response = await api.delete(`/api/work/assignments/${deletingAssignment._id}`);
      toast.success(response.message);
      onChangeAssignments((old) => old.filter((item) => item._id !== deletingAssignment._id));
      if (editingId === deletingAssignment._id) setEditingId(null);
      if (reviewingId === deletingAssignment._id) setReviewingId(null);
      if (submittingId === deletingAssignment._id) setSubmittingId(null);
      setDeletingAssignment(null);
    } catch (error) {
      showError(error);
    } finally {
      setBusyDelete(false);
    }
  };

  return (
    <section aria-label="Assignments">
      <div className="work-section-head">
        <h2>Assignments</h2>
        {canEdit && !creating && (
          <button
            type="button"
            className="btn"
            onClick={() => {
              setEditingId(null);
              setCreating(true);
            }}
          >
            New assignment
          </button>
        )}
      </div>

      {canEdit && creating && (
        <AssignmentEditor
          courseId={courseId}
          onSaved={handleSaved}
          onCancel={() => setCreating(false)}
        />
      )}

      {assignments.length === 0 ? (
        <p className="work-empty">No assignments have been added yet.</p>
      ) : (
        <div className="work-list">
          {assignments.map((assignment) => {
            const badge = !canEdit && isTaker ? statusBadgeFor(assignment.mySubmission) : null;
            return (
              <article key={assignment._id} className="work-card">
                {canEdit && editingId === assignment._id ? (
                  <AssignmentEditor
                    courseId={courseId}
                    initialAssignment={assignment}
                    onSaved={handleSaved}
                    onCancel={() => setEditingId(null)}
                  />
                ) : (
                  <>
                    <div className="work-card-head">
                      <h3>{assignment.title}</h3>
                      {badge && <span className={badge.className}>{badge.label}</span>}
                    </div>

                    <div className="work-meta">
                      <span>Max score: {assignment.maxScore}</span>
                      {assignment.dueDate && <span>Due {formatDate(assignment.dueDate)}</span>}
                      {canEdit && (
                        <span>
                          {assignment.submissionsCount ?? 0}{" "}
                          {(assignment.submissionsCount ?? 0) === 1
                            ? "submission"
                            : "submissions"}{" "}
                          ({assignment.reviewedCount ?? 0} reviewed)
                        </span>
                      )}
                    </div>

                    <p className="work-body">{assignment.instructions}</p>

                    {canEdit && (
                      <div className="work-actions">
                        <button
                          type="button"
                          className="btn btn-plain"
                          onClick={() =>
                            setReviewingId((old) =>
                              old === assignment._id ? null : assignment._id
                            )
                          }
                        >
                          {reviewingId === assignment._id
                            ? "Hide submissions"
                            : "Review submissions"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-plain"
                          onClick={() => {
                            setCreating(false);
                            setEditingId(assignment._id);
                          }}
                        >
                          Edit
                        </button>
                        {isTaker && (
                          <button
                            type="button"
                            className="btn btn-plain"
                            onClick={() =>
                              setSubmittingId((old) =>
                                old === assignment._id ? null : assignment._id
                              )
                            }
                          >
                            {submittingId === assignment._id ? "Hide my response" : "Submit work"}
                          </button>
                        )}
                        <button
                          type="button"
                          className="work-link-btn work-link-danger"
                          onClick={() => setDeletingAssignment(assignment)}
                        >
                          Delete
                        </button>
                      </div>
                    )}

                    {canEdit && reviewingId === assignment._id && (
                      <SubmissionReview
                        assignment={assignment}
                        onReviewedCountChange={handleReviewedCountChange}
                      />
                    )}

                    {((!canEdit && isTaker) ||
                      (canEdit && isTaker && submittingId === assignment._id)) && (
                      <AssignmentSubmission
                        assignment={assignment}
                        onSubmitted={handleSubmitted}
                      />
                    )}
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={deletingAssignment !== null}
        title={deletingAssignment ? `Delete "${deletingAssignment.title}"?` : ""}
        confirmLabel="Delete assignment"
        danger
        busy={busyDelete}
        onConfirm={confirmDelete}
        onCancel={() => setDeletingAssignment(null)}
      >
        <p>This deletes the assignment and all learner submissions for it. This cannot be undone.</p>
      </ConfirmDialog>
    </section>
  );
};

AssignmentSection.propTypes = {
  courseId: PropTypes.string.isRequired,
  assignments: PropTypes.arrayOf(PropTypes.object).isRequired,
  canEdit: PropTypes.bool.isRequired,
  isTaker: PropTypes.bool.isRequired,
  onChangeAssignments: PropTypes.func.isRequired,
};

export default AssignmentSection;
