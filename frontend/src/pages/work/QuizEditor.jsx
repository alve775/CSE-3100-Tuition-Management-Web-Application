import { useState } from "react";
import PropTypes from "prop-types";
import toast from "react-hot-toast";
import { api, getFieldErrors, showError } from "../../api.js";
import Field from "../../components/form/Field.jsx";

const emptyQuestion = () => ({ prompt: "", options: ["", ""], correctOption: 0 });

const QuizEditor = ({ courseId, initialQuiz = null, onSaved, onCancel }) => {
  const [title, setTitle] = useState(initialQuiz?.title ?? "");
  const [description, setDescription] = useState(initialQuiz?.description ?? "");
  const [questions, setQuestions] = useState(() =>
    initialQuiz?.questions?.length
      ? initialQuiz.questions.map((question) => ({
          prompt: question.prompt,
          options: [...question.options],
          correctOption: question.correctOption ?? 0,
        }))
      : [emptyQuestion()]
  );
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const updateQuestion = (qIndex, change) => {
    setQuestions((old) =>
      old.map((question, index) => (index === qIndex ? { ...question, ...change } : question))
    );
  };

  const updateOption = (qIndex, optIndex, value) => {
    setQuestions((old) =>
      old.map((question, index) => {
        if (index !== qIndex) return question;
        const options = question.options.map((opt, i) => (i === optIndex ? value : opt));
        return { ...question, options };
      })
    );
  };

  const addOption = (qIndex) => {
    setQuestions((old) =>
      old.map((question, index) =>
        index === qIndex && question.options.length < 6
          ? { ...question, options: [...question.options, ""] }
          : question
      )
    );
  };

  const removeOption = (qIndex, optIndex) => {
    setQuestions((old) =>
      old.map((question, index) => {
        if (index !== qIndex || question.options.length <= 2) return question;
        const options = question.options.filter((_, i) => i !== optIndex);
        let correctOption = question.correctOption;
        if (correctOption === optIndex) correctOption = 0;
        else if (correctOption > optIndex) correctOption -= 1;
        return { ...question, options, correctOption };
      })
    );
  };

  const addQuestion = () => {
    setQuestions((old) => (old.length < 50 ? [...old, emptyQuestion()] : old));
  };

  const removeQuestion = (qIndex) => {
    setQuestions((old) => (old.length > 1 ? old.filter((_, i) => i !== qIndex) : old));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setErrors({});

    const payload = {
      title,
      description,
      questions: questions.map((question) => ({
        prompt: question.prompt,
        options: question.options,
        correctOption: Number(question.correctOption),
      })),
    };

    try {
      const response = initialQuiz
        ? await api.put(`/api/work/quizzes/${initialQuiz._id}`, payload)
        : await api.post(`/api/course/${courseId}/work/quizzes`, payload);
      toast.success(response.message);
      onSaved(response.quiz, Boolean(initialQuiz));
    } catch (error) {
      setErrors(getFieldErrors(error));
      showError(error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="work-editor-panel">
      <h3>{initialQuiz ? "Edit quiz" : "New quiz"}</h3>
      <form className="form" onSubmit={handleSubmit} noValidate>
        <Field label="Quiz title" error={errors.title}>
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

        <Field label="Description (optional)" error={errors.description}>
          {(field) => (
            <textarea
              {...field}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={2000}
            />
          )}
        </Field>

        <div className="quiz-editor-questions">
          {questions.map((question, qIndex) => (
            <div key={qIndex} className="quiz-editor-question">
              <div className="quiz-editor-qhead">
                <h4>Question {qIndex + 1}</h4>
                {questions.length > 1 && (
                  <button
                    type="button"
                    className="work-link-btn work-link-danger"
                    onClick={() => removeQuestion(qIndex)}
                  >
                    Remove question
                  </button>
                )}
              </div>

              <Field
                label={`Question ${qIndex + 1} prompt`}
                error={errors[`questions.${qIndex}.prompt`]}
              >
                {(field) => (
                  <input
                    {...field}
                    type="text"
                    value={question.prompt}
                    onChange={(event) => updateQuestion(qIndex, { prompt: event.target.value })}
                    maxLength={500}
                    required
                  />
                )}
              </Field>

              <div className="quiz-editor-options">
                {question.options.map((option, optIndex) => (
                  <div key={optIndex} className="quiz-editor-option-row">
                    <Field
                      label={`Question ${qIndex + 1} option ${optIndex + 1}`}
                      error={errors[`questions.${qIndex}.options.${optIndex}`]}
                    >
                      {(field) => (
                        <input
                          {...field}
                          type="text"
                          value={option}
                          onChange={(event) => updateOption(qIndex, optIndex, event.target.value)}
                          maxLength={300}
                          required
                        />
                      )}
                    </Field>
                    {question.options.length > 2 && (
                      <button
                        type="button"
                        className="work-link-btn work-link-danger"
                        onClick={() => removeOption(qIndex, optIndex)}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {question.options.length < 6 && (
                <button
                  type="button"
                  className="work-link-btn"
                  onClick={() => addOption(qIndex)}
                >
                  Add option
                </button>
              )}

              <Field
                label={`Question ${qIndex + 1} correct answer`}
                hint="Stored on the server for grading and never shown to learners."
                error={errors[`questions.${qIndex}.correctOption`]}
              >
                {(field) => (
                  <select
                    {...field}
                    value={question.correctOption}
                    onChange={(event) =>
                      updateQuestion(qIndex, { correctOption: Number(event.target.value) })
                    }
                  >
                    {question.options.map((option, optIndex) => (
                      <option key={optIndex} value={optIndex}>
                        Option {optIndex + 1}
                        {option.trim() ? `: ${option.trim()}` : ""}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
            </div>
          ))}
        </div>

        <div className="work-actions">
          {questions.length < 50 && (
            <button type="button" className="btn btn-plain" onClick={addQuestion} disabled={saving}>
              Add question
            </button>
          )}
          <button type="submit" className="btn" disabled={saving}>
            {saving ? "Saving..." : initialQuiz ? "Save quiz" : "Create quiz"}
          </button>
          <button type="button" className="btn btn-plain" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
};

QuizEditor.propTypes = {
  courseId: PropTypes.string.isRequired,
  initialQuiz: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
    description: PropTypes.string,
    questions: PropTypes.arrayOf(
      PropTypes.shape({
        prompt: PropTypes.string.isRequired,
        options: PropTypes.arrayOf(PropTypes.string).isRequired,
        correctOption: PropTypes.number,
      })
    ),
  }),
  onSaved: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
};

export default QuizEditor;
