import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { api, getErrorMessage } from "../../api.js";
import { formatDate } from "../../format.js";

const QuizResults = ({ quizId }) => {
  const [attempts, setAttempts] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setAttempts(null);
    setError("");
    api
      .get(`/api/work/quizzes/${quizId}/attempts`)
      .then((data) => {
        if (active) setAttempts(data.attempts);
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err));
      });
    return () => {
      active = false;
    };
  }, [quizId]);

  return (
    <div className="work-subpanel">
      <h4>Learner attempts</h4>
      {error ? (
        <p className="work-inline-error" role="alert">
          {error}
        </p>
      ) : !attempts ? (
        <p role="status" className="work-empty">
          Loading attempts...
        </p>
      ) : attempts.length === 0 ? (
        <p className="work-empty">No learner attempts yet.</p>
      ) : (
        <table className="work-table">
          <thead>
            <tr>
              <th scope="col">Learner</th>
              <th scope="col">Score</th>
              <th scope="col">Percentage</th>
              <th scope="col">Submitted</th>
            </tr>
          </thead>
          <tbody>
            {attempts.map((attempt) => (
              <tr key={attempt._id}>
                <th scope="row">{attempt.student?.name ?? "Deleted user"}</th>
                <td>
                  {attempt.score} / {attempt.total}
                </td>
                <td>{attempt.percentage}%</td>
                <td>{formatDate(attempt.submittedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

QuizResults.propTypes = {
  quizId: PropTypes.string.isRequired,
};

export default QuizResults;
