import { useState } from "react";
import PropTypes from "prop-types";
import toast from "react-hot-toast";
import { Link, useParams } from "react-router-dom";
import { api, getErrorMessage, getFieldErrors, showError } from "../../api.js";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import Message from "../../components/Message.jsx";
import Sheet from "../../components/book/Sheet.jsx";
import { CoursesData } from "../../components/context/CoursesContext.jsx";
import Field from "../../components/form/Field.jsx";
import { formatDate } from "../../format.js";
import { usePageTitle } from "../../usePageTitle.js";
import { useDiscussion } from "./useDiscussion.js";
import "./work.css";

const ReplyForm = ({ threadId, onReplied }) => {
  const [body, setBody] = useState("");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const response = await api.post(`/api/work/discussions/${threadId}/replies`, { body });
      toast.success(response.message);
      setBody("");
      onReplied(response.thread);
    } catch (error) {
      setErrors(getFieldErrors(error));
      showError(error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="form discussion-reply-form" onSubmit={handleSubmit} noValidate>
      <Field label="Write a reply" error={errors.body}>
        {(field) => (
          <textarea
            {...field}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={3000}
            required
          />
        )}
      </Field>
      <div className="work-actions">
        <button type="submit" className="btn btn-plain" disabled={saving}>
          {saving ? "Posting..." : "Post reply"}
        </button>
      </div>
    </form>
  );
};

ReplyForm.propTypes = {
  threadId: PropTypes.string.isRequired,
  onReplied: PropTypes.func.isRequired,
};

// Route: /courses/:id/lessons/:lessonId/discussion
// Q&A threads and replies for course watchers (enrolled learners and course editors).
const Discussion = () => {
  const { id, lessonId } = useParams();
  const { courses, loading: coursesLoading, error: coursesError, loadCourses } = CoursesData();
  const course = courses.find((item) => item._id === id);
  const { data, error, loading, loadDiscussion, setData } = useDiscussion(course ? lessonId : null);

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [errors, setErrors] = useState({});
  const [posting, setPosting] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null); // { type: "thread"|"reply", threadId, replyId?, label }
  const [busyDelete, setBusyDelete] = useState(false);

  const mismatchedCourse = Boolean(data?.lecture && data.lecture.course !== id);
  usePageTitle(
    !mismatchedCourse && data?.lecture?.title
      ? `Discussion — ${data.lecture.title}`
      : "Lesson discussion"
  );

  if (coursesError) {
    return (
      <Message title="This discussion could not be loaded" role="alert">
        <p>{coursesError}</p>
        <button type="button" onClick={loadCourses} className="btn">
          Try again
        </button>
      </Message>
    );
  }

  if (!coursesLoading && !course) {
    return (
      <Message title="There is no such course">
        <p>The address may be wrong, or the course was removed.</p>
        <Link to="/courses" className="btn">
          Browse courses
        </Link>
      </Message>
    );
  }

  if (error || mismatchedCourse) {
    const status = error?.response?.status;
    if (status === 403) {
      return (
        <Message title={getErrorMessage(error)} role="alert">
          <Link to={`/courses/${id}`} className="btn">
            Open the course
          </Link>
        </Message>
      );
    }
    if (mismatchedCourse || status === 404 || status === 400) {
      return (
        <Message title="There is no such lesson" role="alert">
          <p>The teacher may have removed it.</p>
          <Link to={`/courses/${id}`} className="btn">
            Back to the course
          </Link>
        </Message>
      );
    }
    return (
      <Message title="This discussion could not be loaded" role="alert">
        <p>{getErrorMessage(error)}</p>
        <button type="button" onClick={loadDiscussion} className="btn">
          Try again
        </button>
      </Message>
    );
  }

  if (coursesLoading || loading || !data) {
    return (
      <p className="page-message" role="status">
        Loading discussion...
      </p>
    );
  }

  const handleAsk = async (event) => {
    event.preventDefault();
    setPosting(true);
    setErrors({});
    try {
      const response = await api.post(`/api/lecture/${lessonId}/discussions`, { title, body });
      toast.success(response.message);
      setTitle("");
      setBody("");
      setData((old) => ({
        ...old,
        threads: [response.thread, ...old.threads],
      }));
    } catch (err) {
      setErrors(getFieldErrors(err));
      showError(err);
    } finally {
      setPosting(false);
    }
  };

  const handleReplied = (updatedThread) => {
    setData((old) => ({
      ...old,
      threads: old.threads.map((thread) =>
        thread._id === updatedThread._id ? updatedThread : thread
      ),
    }));
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setBusyDelete(true);
    try {
      if (pendingDelete.type === "thread") {
        const response = await api.delete(`/api/work/discussions/${pendingDelete.threadId}`);
        toast.success(response.message);
        setData((old) => ({
          ...old,
          threads: old.threads.filter((thread) => thread._id !== pendingDelete.threadId),
        }));
      } else {
        const response = await api.delete(
          `/api/work/discussions/${pendingDelete.threadId}/replies/${pendingDelete.replyId}`
        );
        toast.success(response.message);
        setData((old) => ({
          ...old,
          threads: old.threads.map((thread) =>
            thread._id === pendingDelete.threadId
              ? {
                  ...thread,
                  replies: thread.replies.filter((reply) => reply._id !== pendingDelete.replyId),
                }
              : thread
          ),
        }));
      }
      setPendingDelete(null);
    } catch (err) {
      showError(err);
    } finally {
      setBusyDelete(false);
    }
  };

  return (
    <div className="container page discussion-page">
      <div className="work-nav">
        <Link to={`/courses/${id}/lessons/${lessonId}`} className="back-link">
          Back to {data.lecture.title}
        </Link>
        <Link to={`/courses/${id}`} className="back-link">
          {course.title}
        </Link>
      </div>

      <div className="work-head">
        <h1>Discussion</h1>
        <p className="work-subtitle">
          Questions and answers for {data.lecture.title}
        </p>
      </div>

      <Sheet color={course.cloth.color}>
        <section className="discussion-ask" aria-label="Ask a question">
          <h2>Ask a question</h2>
          <form className="form" onSubmit={handleAsk} noValidate>
            <Field label="Question title" error={errors.title}>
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
            <Field label="Details" error={errors.body}>
              {(field) => (
                <textarea
                  {...field}
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  maxLength={5000}
                  required
                />
              )}
            </Field>
            <div className="work-actions">
              <button type="submit" className="btn" disabled={posting}>
                {posting ? "Posting..." : "Post question"}
              </button>
            </div>
          </form>
        </section>
      </Sheet>

      <Sheet color={course.cloth.color}>
        <section aria-label="Questions and replies">
          <div className="work-section-head">
            <h2>
              Questions ({data.threads.length})
            </h2>
          </div>

          {data.threads.length === 0 ? (
            <p className="work-empty">No questions yet. Start the discussion for this lesson.</p>
          ) : (
            <div className="discussion-threads">
              {data.threads.map((thread) => (
                <article key={thread._id} className="discussion-thread">
                  <div className="work-card-head">
                    <h3>{thread.title}</h3>
                    {thread.canDelete && (
                      <button
                        type="button"
                        className="work-link-btn work-link-danger"
                        onClick={() =>
                          setPendingDelete({
                            type: "thread",
                            threadId: thread._id,
                            label: `Delete "${thread.title}"?`,
                          })
                        }
                      >
                        Delete
                      </button>
                    )}
                  </div>

                  <div className="work-meta">
                    <span>{thread.author.name}</span>
                    {thread.author.isTeacher && (
                      <span className="work-badge work-badge-teacher">Teacher</span>
                    )}
                    <span>{formatDate(thread.createdAt)}</span>
                    <span>
                      {thread.replies.length}{" "}
                      {thread.replies.length === 1 ? "reply" : "replies"}
                    </span>
                  </div>

                  <p className="work-body">{thread.body}</p>

                  {thread.replies.length > 0 && (
                    <div className="discussion-replies">
                      {thread.replies.map((reply) => (
                        <div key={reply._id} className="discussion-reply">
                          <div className="work-card-head">
                            <div className="work-meta" style={{ marginTop: 0 }}>
                              <strong>{reply.author.name}</strong>
                              {reply.author.isTeacher && (
                                <span className="work-badge work-badge-teacher">Teacher</span>
                              )}
                              <span>{formatDate(reply.createdAt)}</span>
                            </div>
                            {reply.canDelete && (
                              <button
                                type="button"
                                className="work-link-btn work-link-danger"
                                onClick={() =>
                                  setPendingDelete({
                                    type: "reply",
                                    threadId: thread._id,
                                    replyId: reply._id,
                                    label: "Delete this reply?",
                                  })
                                }
                              >
                                Delete
                              </button>
                            )}
                          </div>
                          <p className="work-body" style={{ marginTop: 8 }}>
                            {reply.body}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  <ReplyForm threadId={thread._id} onReplied={handleReplied} />
                </article>
              ))}
            </div>
          )}
        </section>
      </Sheet>

      <ConfirmDialog
        open={pendingDelete !== null}
        title={pendingDelete?.label ?? ""}
        confirmLabel="Delete"
        danger
        busy={busyDelete}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      >
        <p>
          {pendingDelete?.type === "thread"
            ? "This removes the question and all of its replies. This cannot be undone."
            : "This removes the reply. This cannot be undone."}
        </p>
      </ConfirmDialog>
    </div>
  );
};

export default Discussion;
