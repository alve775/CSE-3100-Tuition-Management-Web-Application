import { useState } from "react";
import PropTypes from "prop-types";
import toast from "react-hot-toast";
import { api, showError } from "../../api.js";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import QuizEditor from "./QuizEditor.jsx";
import QuizResults from "./QuizResults.jsx";
import QuizTaker from "./QuizTaker.jsx";

const QuizSection = ({ courseId, quizzes, canEdit, isTaker, onChangeQuizzes }) => {
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [resultsId, setResultsId] = useState(null);
  const [takingId, setTakingId] = useState(null);
  const [deletingQuiz, setDeletingQuiz] = useState(null);
  const [busyDelete, setBusyDelete] = useState(false);

  const handleSaved = (savedQuiz, isUpdate) => {
    if (isUpdate) {
      onChangeQuizzes((old) =>
        old.map((quiz) => (quiz._id === savedQuiz._id ? { ...quiz, ...savedQuiz } : quiz))
      );
      setEditingId(null);
    } else {
      onChangeQuizzes((old) => [...old, savedQuiz]);
      setCreating(false);
    }
  };

  const handleAttemptSubmitted = (quizId, response) => {
    onChangeQuizzes((old) =>
      old.map((quiz) =>
        quiz._id === quizId
          ? {
              ...quiz,
              myLatestAttempt: response.attempt,
              myBestScore: response.myBestScore,
              myBestPercentage: response.myBestPercentage,
              myAttemptsCount: response.myAttemptsCount,
            }
          : quiz
      )
    );
  };

  const confirmDelete = async () => {
    if (!deletingQuiz) return;
    setBusyDelete(true);
    try {
      const response = await api.delete(`/api/work/quizzes/${deletingQuiz._id}`);
      toast.success(response.message);
      onChangeQuizzes((old) => old.filter((quiz) => quiz._id !== deletingQuiz._id));
      if (editingId === deletingQuiz._id) setEditingId(null);
      if (resultsId === deletingQuiz._id) setResultsId(null);
      if (takingId === deletingQuiz._id) setTakingId(null);
      setDeletingQuiz(null);
    } catch (error) {
      showError(error);
    } finally {
      setBusyDelete(false);
    }
  };

  return (
    <section aria-label="Quizzes">
      <div className="work-section-head">
        <h2>Quizzes</h2>
        {canEdit && !creating && (
          <button
            type="button"
            className="btn"
            onClick={() => {
              setEditingId(null);
              setCreating(true);
            }}
          >
            New quiz
          </button>
        )}
      </div>

      {canEdit && creating && (
        <QuizEditor
          courseId={courseId}
          onSaved={handleSaved}
          onCancel={() => setCreating(false)}
        />
      )}

      {quizzes.length === 0 ? (
        <p className="work-empty">No quizzes have been added yet.</p>
      ) : (
        <div className="work-list">
          {quizzes.map((quiz) => (
            <article key={quiz._id} className="work-card">
              {canEdit && editingId === quiz._id ? (
                <QuizEditor
                  courseId={courseId}
                  initialQuiz={quiz}
                  onSaved={handleSaved}
                  onCancel={() => setEditingId(null)}
                />
              ) : (
                <>
                  <div className="work-card-head">
                    <h3>{quiz.title}</h3>
                    <span className="work-badge">
                      {quiz.questions.length}{" "}
                      {quiz.questions.length === 1 ? "question" : "questions"}
                    </span>
                  </div>

                  {quiz.description && <p className="work-body">{quiz.description}</p>}

                  {canEdit && (
                    <div className="work-meta">
                      <span>
                        {quiz.attemptsCount ?? 0}{" "}
                        {(quiz.attemptsCount ?? 0) === 1 ? "attempt" : "attempts"}
                      </span>
                      {quiz.averagePercentage != null && (
                        <span>Average: {quiz.averagePercentage}%</span>
                      )}
                    </div>
                  )}

                  {canEdit && (
                    <div className="work-actions">
                      <button
                        type="button"
                        className="btn btn-plain"
                        onClick={() =>
                          setResultsId((old) => (old === quiz._id ? null : quiz._id))
                        }
                      >
                        {resultsId === quiz._id ? "Hide results" : "Results"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-plain"
                        onClick={() => {
                          setCreating(false);
                          setEditingId(quiz._id);
                        }}
                      >
                        Edit
                      </button>
                      {isTaker && (
                        <button
                          type="button"
                          className="btn btn-plain"
                          onClick={() =>
                            setTakingId((old) => (old === quiz._id ? null : quiz._id))
                          }
                        >
                          {takingId === quiz._id ? "Close quiz" : "Take quiz"}
                        </button>
                      )}
                      <button
                        type="button"
                        className="work-link-btn work-link-danger"
                        onClick={() => setDeletingQuiz(quiz)}
                      >
                        Delete
                      </button>
                    </div>
                  )}

                  {canEdit && resultsId === quiz._id && <QuizResults quizId={quiz._id} />}

                  {((!canEdit && isTaker) || (canEdit && isTaker && takingId === quiz._id)) && (
                    <QuizTaker quiz={quiz} onSubmitted={handleAttemptSubmitted} />
                  )}
                </>
              )}
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={deletingQuiz !== null}
        title={deletingQuiz ? `Delete "${deletingQuiz.title}"?` : ""}
        confirmLabel="Delete quiz"
        danger
        busy={busyDelete}
        onConfirm={confirmDelete}
        onCancel={() => setDeletingQuiz(null)}
      >
        <p>This deletes the quiz and all learner attempts for it. This cannot be undone.</p>
      </ConfirmDialog>
    </section>
  );
};

QuizSection.propTypes = {
  courseId: PropTypes.string.isRequired,
  quizzes: PropTypes.arrayOf(PropTypes.object).isRequired,
  canEdit: PropTypes.bool.isRequired,
  isTaker: PropTypes.bool.isRequired,
  onChangeQuizzes: PropTypes.func.isRequired,
};

export default QuizSection;
