import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { api, getErrorMessage, showError } from "../../api.js";
import OpenBook from "../../components/book/OpenBook.jsx";
import Sheet from "../../components/book/Sheet.jsx";
import { progressText } from "../../components/book/progress.js";
import { siteName } from "../../config.js";
import { formatDate, formatDuration } from "../../format.js";
import { usePageTitle } from "../../usePageTitle.js";
import Endpaper from "../auth/Endpaper.jsx";
import CompletionStamp from "./CompletionStamp.jsx";
import "./records.css";

const FILTERS = [
  { id: "all", label: "All courses" },
  { id: "completed", label: "Completed" },
  { id: "in-progress", label: "In progress" },
];

const nextLabel = (entry) => {
  if (entry.doneCount === 0) return "Start";
  return entry.completed ? "Watch again" : "Continue";
};

const Passport = () => {
  const navigate = useNavigate();
  const [passport, setPassport] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [issuingCourseId, setIssuingCourseId] = useState(null);
  const requestId = useRef(0);
  usePageTitle("Reading passport");

  const loadPassport = useCallback(async () => {
    const id = ++requestId.current;
    setError("");
    try {
      const data = await api.get("/api/passport");
      if (id !== requestId.current) return;
      setPassport(data);
    } catch (err) {
      if (id !== requestId.current) return;
      setError(getErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    loadPassport();
  }, [loadPassport]);

  const issueCertificate = async (courseId) => {
    setIssuingCourseId(courseId);
    try {
      const { message, certificate } = await api.post(`/api/passport/courses/${courseId}/certificate`);
      setPassport((current) => {
        if (!current) return current;
        let newlyIssued = false;
        const entries = current.entries.map((entry) => {
          if (entry.course._id !== courseId) return entry;
          if (!entry.certificate) newlyIssued = true;
          return {
            ...entry,
            certificate: { code: certificate.code, issuedAt: certificate.issuedAt },
          };
        });
        return {
          ...current,
          summary: {
            ...current.summary,
            certificatesIssued: current.summary.certificatesIssued + (newlyIssued ? 1 : 0),
          },
          entries,
        };
      });
      toast.success(message || "Certificate issued");
      navigate(`/certificates/${certificate.code}`);
    } catch (err) {
      showError(err);
    } finally {
      setIssuingCourseId(null);
    }
  };

  if (error) {
    return (
      <div className="container page records-page">
        <div className="page-head">
          <h1>Reading passport</h1>
          <Link to="/my-courses" className="btn btn-plain">My courses</Link>
        </div>
        <div role="alert">
          <p>Your reading passport could not be loaded. {error}</p>
          <button type="button" className="btn" onClick={loadPassport}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!passport) {
    return (
      <div className="container page records-page">
        <h1>Reading passport</h1>
        <p role="status">Loading reading passport...</p>
      </div>
    );
  }

  const { reader, summary, entries } = passport;
  const completedEntries = entries.filter((entry) => entry.completed);
  const filteredEntries = entries.filter((entry) => {
    if (filter === "completed") return entry.completed;
    if (filter === "in-progress") return !entry.completed;
    return true;
  });

  return (
    <div className="container page records-page">
      <div className="page-head">
        <h1>Reading passport</h1>
        <div className="records-actions">
          <Link to="/certificates" className="btn btn-plain">Verify a certificate</Link>
          <Link to="/my-courses" className="btn btn-plain">My courses</Link>
        </div>
      </div>

      <div className="passport-folio">
        <OpenBook
          still
          left={
            <>
              <Endpaper />
              <div className="passport-bookplate">
                <p className="passport-kicker">{siteName} Library Record</p>
                <p className="passport-reader-name">{reader.name}</p>
                <dl className="passport-meta">
                  {reader.memberSince && (
                    <div>
                      <dt>Member since</dt>
                      <dd>{formatDate(reader.memberSince)}</dd>
                    </div>
                  )}
                  <div>
                    <dt>Stamps earned</dt>
                    <dd>{summary.completedCourses}</dd>
                  </div>
                </dl>
              </div>
            </>
          }
          right={
            <>
              <h2>Reading ledger</h2>
              <dl className="passport-summary-grid">
                <div className="passport-stat">
                  <dt>Enrolled courses</dt>
                  <dd>{summary.enrolledCourses}</dd>
                </div>
                <div className="passport-stat">
                  <dt>Completed</dt>
                  <dd>{summary.completedCourses}</dd>
                </div>
                <div className="passport-stat">
                  <dt>Lessons done</dt>
                  <dd>
                    {summary.lessonsCompleted}
                    <span className="records-muted"> / {summary.totalLessons}</span>
                  </dd>
                </div>
                <div className="passport-stat">
                  <dt>Certificates</dt>
                  <dd>{summary.certificatesIssued}</dd>
                </div>
              </dl>
              <p className="passport-summary-note">
                {summary.enrolledCourses === 0
                  ? "Join a course and finish every lesson to collect your first library stamp and certificate."
                  : `${summary.completionRate}% of your enrolled courses are currently complete. Completion is checked against every current lesson.`}
              </p>
            </>
          }
        />
      </div>

      {entries.length === 0 ? (
        <section className="passport-section">
          <Sheet>
            <h2>No entries yet</h2>
            <p className="passport-summary-note">
              Your reading passport records every course you take and stamps each one when all lessons are complete.
            </p>
            <div className="records-actions" style={{ marginTop: "20px" }}>
              <Link to="/courses" className="btn">Browse courses</Link>
              <Link to="/certificates" className="btn btn-plain">Verify a certificate</Link>
            </div>
          </Sheet>
        </section>
      ) : (
        <>
          {completedEntries.length > 0 && (
            <section className="passport-section" aria-labelledby="passport-stamps-heading">
              <Sheet>
                <div className="passport-section-head">
                  <h2 id="passport-stamps-heading">Completed stamps</h2>
                  <p className="records-muted">
                    {completedEntries.length}{" "}
                    {completedEntries.length === 1 ? "course stamped" : "courses stamped"}
                  </p>
                </div>

                <div className="passport-stamps-grid">
                  {completedEntries.map((entry) => {
                    const isIssuing = issuingCourseId === entry.course._id;
                    return (
                      <article key={entry.course._id} className="passport-stamp-card">
                        <div className="passport-stamp-top">
                          <div>
                            <Link to={`/courses/${entry.course._id}`} className="passport-stamp-title">
                              {entry.course.title}
                            </Link>
                            <p className="passport-log-sub">
                              {entry.course.category} · {entry.course.createdBy}
                              {entry.course.duration ? ` · ${formatDuration(entry.course.duration)}` : ""}
                            </p>
                          </div>
                          <CompletionStamp
                            variant="paper"
                            label="Completed"
                            detail={entry.certificate ? formatDate(entry.certificate.issuedAt) : siteName}
                          />
                        </div>

                        <p className="records-muted">
                          {progressText(entry.doneCount, entry.lessons)}
                        </p>

                        {entry.certificate && (
                          <p className="records-muted">
                            ID: <span className="records-code">{entry.certificate.code}</span>
                          </p>
                        )}

                        <div className="passport-stamp-actions">
                          {entry.certificate ? (
                            <Link
                              to={`/certificates/${entry.certificate.code}`}
                              className="btn"
                              aria-label={`View certificate for ${entry.course.title}`}
                            >
                              View certificate
                            </Link>
                          ) : (
                            <button
                              type="button"
                              className="btn"
                              disabled={isIssuing}
                              onClick={() => issueCertificate(entry.course._id)}
                              aria-label={`Issue certificate for ${entry.course.title}`}
                            >
                              {isIssuing ? "Issuing..." : "Issue certificate"}
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </Sheet>
            </section>
          )}

          <section className="passport-section" aria-labelledby="passport-log-heading">
            <Sheet>
              <div className="passport-section-head">
                <h2 id="passport-log-heading">Reading log</h2>
                <div className="passport-filters" role="group" aria-label="Filter courses">
                  {FILTERS.map(({ id, label }) => (
                    <button
                      key={id}
                      type="button"
                      className="passport-filter-btn"
                      aria-pressed={filter === id}
                      onClick={() => setFilter(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredEntries.length === 0 ? (
                <p className="passport-summary-note">No courses match this filter.</p>
              ) : (
                <ul className="passport-log-list">
                  {filteredEntries.map((entry) => {
                    const actionName = nextLabel(entry);
                    return (
                      <li key={entry.course._id} className="passport-log-row">
                        <div>
                          <Link to={`/courses/${entry.course._id}`} className="passport-log-title">
                            {entry.course.title}
                          </Link>
                          <p className="passport-log-sub">
                            {entry.course.category} · {entry.course.createdBy}
                            {entry.enrolledAt ? ` · Joined ${formatDate(entry.enrolledAt)}` : ""}
                          </p>
                        </div>

                        <div className="passport-log-progress">
                          <span>
                            {entry.lessons === 0
                              ? "No lessons yet"
                              : `${progressText(entry.doneCount, entry.lessons)} (${entry.percent}%)`}
                          </span>
                          <div className="records-progress-track" aria-hidden="true">
                            <div
                              className={
                                entry.completed
                                  ? "records-progress-fill is-complete"
                                  : "records-progress-fill"
                              }
                              style={{ width: `${entry.percent}%` }}
                            />
                          </div>
                        </div>

                        <div className="passport-log-actions">
                          {entry.next && (
                            <Link
                              to={`/courses/${entry.course._id}/lessons/${entry.next}`}
                              className="btn btn-plain"
                              aria-label={`${actionName}: ${entry.course.title}`}
                            >
                              {actionName}
                            </Link>
                          )}
                          {entry.certificate && (
                            <Link
                              to={`/certificates/${entry.certificate.code}`}
                              aria-label={`Certificate: ${entry.course.title}`}
                            >
                              Certificate
                            </Link>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Sheet>
          </section>
        </>
      )}
    </div>
  );
};

export default Passport;
