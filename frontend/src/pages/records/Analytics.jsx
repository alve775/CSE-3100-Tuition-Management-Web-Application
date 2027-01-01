import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, getErrorMessage } from "../../api.js";
import Message from "../../components/Message.jsx";
import Sheet from "../../components/book/Sheet.jsx";
import { formatDuration, formatVideoLength } from "../../format.js";
import { usePageTitle } from "../../usePageTitle.js";
import "./records.css";

// Turns "2026-11" into "Nov 2026"
const formatMonth = (monthKey) => {
  const [year, month] = String(monthKey).split("-").map(Number);
  if (!year || !month) return monthKey;
  const date = new Date(Date.UTC(year, month - 1, 1));
  return date.toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
};

const Analytics = () => {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [errorStatus, setErrorStatus] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const requestId = useRef(0);

  usePageTitle(data ? `Analytics — ${data.course.title}` : "Course analytics");

  const loadAnalytics = useCallback(async () => {
    const req = ++requestId.current;
    setLoading(true);
    setErrorStatus(null);
    setErrorMessage("");
    try {
      const response = await api.get(`/api/teach/courses/${id}/analytics`);
      if (req !== requestId.current) return;
      setData(response);
    } catch (err) {
      if (req !== requestId.current) return;
      setErrorStatus(err.response?.status ?? null);
      setErrorMessage(getErrorMessage(err));
    } finally {
      if (req === requestId.current) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (loading && !data) {
    return (
      <div className="container page records-page">
        <Link to="/teach" className="back-link">Teach</Link>
        <h1>Course analytics</h1>
        <p role="status">Loading analytics...</p>
      </div>
    );
  }

  if (errorMessage && (errorStatus === 403 || errorStatus === 404 || errorStatus === 400)) {
    const title = errorStatus === 403
      ? "This is not your course"
      : "There is no such course";
    return (
      <Message title={title} role="alert">
        <p>{errorMessage}</p>
        <Link to="/teach" className="btn">Teach</Link>
      </Message>
    );
  }

  if (errorMessage && !data) {
    return (
      <div className="container page records-page">
        <Link to="/teach" className="back-link">Teach</Link>
        <h1>Course analytics</h1>
        <div role="alert">
          <p>Course analytics could not be loaded. {errorMessage}</p>
          <button type="button" className="btn" onClick={loadAnalytics}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  const { course, summary, progressDistribution, enrollmentTrend, lessons } = data;
  const maxTrend = Math.max(1, ...enrollmentTrend.map((point) => point.count));
  const biggestDrop = lessons.reduce(
    (best, lesson) => (lesson.dropOffCount > (best?.dropOffCount ?? 0) ? lesson : best),
    null
  );

  return (
    <div className="container page records-page">
      <div className="analytics-nav">
        <Link to="/teach" className="back-link">Teach</Link>
        <Link to={`/teach/${course._id}`} className="back-link">Edit course</Link>
      </div>

      <div className="page-head">
        <div>
          <h1>{course.title}</h1>
          <p className="records-muted">
            {course.category} · {course.createdBy}
            {course.duration ? ` · ${formatDuration(course.duration)}` : ""}
            {summary.totalDurationSeconds
              ? ` · ${formatVideoLength(summary.totalDurationSeconds)} total video`
              : ""}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-plain"
          disabled={loading}
          onClick={loadAnalytics}
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {errorMessage && (
        <div role="alert" style={{ marginTop: "16px" }}>
          <p>Could not refresh analytics. {errorMessage}</p>
        </div>
      )}

      <dl className="analytics-kpi-grid" aria-label="Course summary metrics">
        <div className="analytics-kpi">
          <dt>Enrolled students</dt>
          <dd>{summary.enrolledStudents}</dd>
          <p>
            {summary.activeStudents} active · {summary.notStartedStudents} not started
          </p>
        </div>
        <div className="analytics-kpi">
          <dt>Completion rate</dt>
          <dd>{summary.completionRate}%</dd>
          <p>
            {summary.completedStudents} of {summary.enrolledStudents} completed
          </p>
        </div>
        <div className="analytics-kpi">
          <dt>Average progress</dt>
          <dd>{summary.averageProgress}%</dd>
          <p>
            {summary.totalLessonCompletions} lesson{" "}
            {summary.totalLessonCompletions === 1 ? "completion" : "completions"}
          </p>
        </div>
        <div className="analytics-kpi">
          <dt>Certificates issued</dt>
          <dd>{summary.certificatesIssued}</dd>
          <p>
            {summary.totalLessons} current{" "}
            {summary.totalLessons === 1 ? "lesson" : "lessons"}
          </p>
        </div>
      </dl>

      <div className="analytics-panels">
        <Sheet>
          <h2>Learner progress</h2>
          <p className="records-muted">
            Aggregated across enrolled learners; personal learner details are kept private.
          </p>
          {summary.enrolledStudents === 0 ? (
            <p className="passport-summary-note">No students have enrolled in this course yet.</p>
          ) : (
            <ul className="analytics-bars">
              {progressDistribution.map((bucket) => {
                const pct = Math.round((bucket.count / summary.enrolledStudents) * 100);
                return (
                  <li key={bucket.key} className="analytics-bar-row">
                    <div className="analytics-bar-head">
                      <span>{bucket.label}</span>
                      <strong>
                        {bucket.count} ({pct}%)
                      </strong>
                    </div>
                    <div className="records-progress-track" aria-hidden="true">
                      <div
                        className={
                          bucket.key === "completed"
                            ? "records-progress-fill is-complete"
                            : "records-progress-fill"
                        }
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Sheet>

        <Sheet>
          <h2>Enrollment activity</h2>
          <p className="records-muted">Recent monthly enrollments for this course.</p>
          {enrollmentTrend.length === 0 ? (
            <p className="passport-summary-note">No enrollment activity recorded yet.</p>
          ) : (
            <ul className="analytics-bars">
              {enrollmentTrend.map((point) => {
                const width = Math.round((point.count / maxTrend) * 100);
                return (
                  <li key={point.month} className="analytics-bar-row">
                    <div className="analytics-bar-head">
                      <span>{formatMonth(point.month)}</span>
                      <strong>
                        {point.count} {point.count === 1 ? "student" : "students"}
                      </strong>
                    </div>
                    <div className="records-progress-track" aria-hidden="true">
                      <div className="records-progress-fill" style={{ width: `${width}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Sheet>
      </div>

      <section className="passport-section" aria-labelledby="analytics-lessons-heading">
        <Sheet>
          <h2 id="analytics-lessons-heading">Lesson completions</h2>
          <p className="records-muted">
            Completion counts are derived live from all current lessons in this course.
          </p>

          {biggestDrop && biggestDrop.dropOffCount > 0 && (
            <p className="analytics-callout">
              Largest drop-off occurs at lesson {biggestDrop.position} ({biggestDrop.title}):{" "}
              {biggestDrop.dropOffCount}{" "}
              {biggestDrop.dropOffCount === 1 ? "learner" : "learners"} completed the previous
              lesson but have not finished this one yet.
            </p>
          )}

          {lessons.length === 0 ? (
            <p className="passport-summary-note">
              No lessons in this course yet. Add lessons to track per-lesson completion.
            </p>
          ) : (
            <div className="analytics-table-wrap">
              <table className="analytics-table">
                <thead>
                  <tr>
                    <th scope="col" className="analytics-lesson-pos">#</th>
                    <th scope="col">Lesson</th>
                    <th scope="col">Length</th>
                    <th scope="col">Completed</th>
                    <th scope="col">Rate</th>
                    <th scope="col">Drop-off</th>
                  </tr>
                </thead>
                <tbody>
                  {lessons.map((lesson) => {
                    const isPeakDrop =
                      biggestDrop &&
                      biggestDrop.dropOffCount > 0 &&
                      biggestDrop._id === lesson._id;
                    return (
                      <tr key={lesson._id}>
                        <td className="analytics-lesson-pos">{lesson.position}</td>
                        <th scope="row">{lesson.title}</th>
                        <td>{lesson.duration != null ? formatVideoLength(lesson.duration) : "—"}</td>
                        <td>
                          {lesson.completedCount} / {summary.enrolledStudents}
                        </td>
                        <td>
                          <div className="analytics-lesson-bar">
                            <span>{lesson.completionRate}%</span>
                            <div className="records-progress-track" aria-hidden="true">
                              <div
                                className="records-progress-fill"
                                style={{ width: `${lesson.completionRate}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className={isPeakDrop ? "analytics-dropoff-high" : undefined}>
                          {lesson.position === 1 ? "—" : lesson.dropOffCount}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Sheet>
      </section>
    </div>
  );
};

export default Analytics;
