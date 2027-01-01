import { useState } from "react";
import PropTypes from "prop-types";
import toast from "react-hot-toast";
import { api, showError } from "../../api.js";
import { formatDate } from "../../format.js";

const QuizTaker = ({ quiz, onSubmitted }) => {
  const [answers, setAnswers] = useState(() =>
    Array.from({ length: quiz.questions.length }, () => null)
  );
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState("");
  const [lastResult, setLastResult] = useState(null);

  const selectOption = (qIndex, optIndex) => {
    setLocalError("");
    setAnswers((old) => old.map((value, index) => (index === qIndex ? optIndex : value)));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (answers.some((choice) => choice === null)) {
      setLocalError("Please select an answer for every question.");
      return;
    }

    setSubmitting(true);
    setLocalError("");
    try {
      const response = await api.post(`/api/work/quizzes/${quiz._id}/attempts`, { answers });
      setLastResult(response.attempt);
      toast.success(response.message);
      onSubmitted(quiz._id, response);
    } catch (error) {
      showError(error);
    } finally {
      setSubmitting(false);
    }
  };

  const shownAttempt = lastResult ?? quiz.myLatestAttempt;

  return (
    <div>
      {shownAttempt && (
        <div className="quiz-summary" role="status">
          <strong>
            Latest score: {shownAttempt.score} / {shownAttempt.total} ({shownAttempt.percentage}%)
          </strong>
          {quiz.myAttemptsCount > 0 && (
            <span>
              {" "}
              · Best: {quiz.myBestScore} / {shownAttempt.total} ({quiz.myBestPercentage}%) ·{" "}
              {quiz.myAttemptsCount} {quiz.myAttemptsCount === 1 ? "attempt" : "attempts"}
            </span>
          )}
          {shownAttempt.submittedAt && <span> · {formatDate(shownAttempt.submittedAt)}</span>}
        </div>
      )}

      <form className="quiz-take-form" onSubmit={handleSubmit}>
        {quiz.questions.map((question, qIndex) => (
          <fieldset key={question._id ?? qIndex} className="quiz-question-fieldset">
            <legend>
              {qIndex + 1}. {question.prompt}
            </legend>
            <div className="quiz-option-list">
              {question.options.map((option, optIndex) => (
                <label key={optIndex} className="quiz-option-label">
                  <input
                    type="radio"
                    name={`quiz-${quiz._id}-q-${qIndex}`}
                    value={optIndex}
                    checked={answers[qIndex] === optIndex}
                    onChange={() => selectOption(qIndex, optIndex)}
                    disabled={submitting}
                  />
                  <span>{option}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}

        {localError && (
          <p className="work-inline-error" role="alert">
            {localError}
          </p>
        )}

        <div className="work-actions">
          <button type="submit" className="btn" disabled={submitting}>
            {submitting
              ? "Submitting..."
              : quiz.myAttemptsCount > 0
                ? "Retake quiz"
                : "Submit quiz"}
          </button>
        </div>
      </form>
    </div>
  );
};

QuizTaker.propTypes = {
  quiz: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    questions: PropTypes.arrayOf(
      PropTypes.shape({
        _id: PropTypes.string,
        prompt: PropTypes.string.isRequired,
        options: PropTypes.arrayOf(PropTypes.string).isRequired,
      })
    ).isRequired,
    myLatestAttempt: PropTypes.shape({
      score: PropTypes.number.isRequired,
      total: PropTypes.number.isRequired,
      percentage: PropTypes.number.isRequired,
      submittedAt: PropTypes.string,
    }),
    myBestScore: PropTypes.number,
    myBestPercentage: PropTypes.number,
    myAttemptsCount: PropTypes.number,
  }).isRequired,
  onSubmitted: PropTypes.func.isRequired,
};

export default QuizTaker;
