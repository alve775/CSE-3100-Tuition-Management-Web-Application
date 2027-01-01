import { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import { api, getErrorMessage } from "../../api.js";
import { formatPrice } from "../../format.js";
import { attendanceLabel, formatIsoDate } from "./classesFormat.js";

const ATTENDANCE_BADGE_CLASS = {
  present: "classes-badge-good",
  late: "classes-badge-warn",
  absent: "classes-badge-danger",
  excused: "classes-badge-navy",
};

const formatMoney = (value) => (value === 0 ? "৳ 0" : formatPrice(value));

const ReportsSection = ({ scope, batches, studentId }) => {
  const isManage = scope === "manage";
  const [reports, setReports] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [batchFilter, setBatchFilter] = useState("");

  const loadReports = useCallback(async () => {
    if (scope === "guardian" && !studentId) {
      setReports([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ scope });
    if (batchFilter) params.set("batchId", batchFilter);
    if (scope === "guardian" && studentId) params.set("studentId", studentId);

    try {
      const data = await api.get(`/api/classes/reports?${params.toString()}`);
      setReports(data.reports ?? []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [scope, batchFilter, studentId]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  return (
    <section aria-label="Student progress and attendance reports">
      <div className="classes-section-head">
        <h2>{isManage ? "Student Reports" : "Progress & Attendance Report"}</h2>
      </div>

      {batches.length > 1 && (
        <div className="classes-toolbar">
          <div className="classes-filter-field">
            <label htmlFor={`reports-batch-${scope}`}>Filter by batch</label>
            <select
              id={`reports-batch-${scope}`}
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
            >
              <option value="">All batches</option>
              {batches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name} ({b.classroom})
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {error ? (
        <div role="alert">
          <p>Could not load reports. {error}</p>
          <button type="button" className="btn btn-sm" onClick={loadReports}>
            Try again
          </button>
        </div>
      ) : loading ? (
        <p role="status" className="classes-empty">
          Loading reports...
        </p>
      ) : !reports || reports.length === 0 ? (
        <p className="classes-empty">
          {isManage
            ? "No student reports yet. Assign enrolled students to a batch to track their progress and attendance."
            : "No batch reports available yet."}
        </p>
      ) : (
        <div className="classes-report-list">
          {reports.map((report) => (
            <article
              key={`${report.batch._id}-${report.student._id}`}
              className="classes-report-card"
            >
              <div className="classes-report-head">
                <div>
                  <h3>
                    {isManage ? report.student.name : `${report.course.title} — ${report.batch.name}`}
                  </h3>
                  <p className="classes-muted">
                    {isManage
                      ? `${report.student.email} · ${report.course.title} · ${report.batch.name}`
                      : `Student: ${report.student.name}`}
                  </p>
                </div>
                <span className="classes-badge classes-badge-navy">{report.batch.classroom}</span>
              </div>

              <div className="classes-report-grid">
                <div className="classes-report-block">
                  <h4>Course progress</h4>
                  <div className="classes-report-value">
                    {report.progress.totalLessons > 0
                      ? `${report.progress.percent}%`
                      : "No lessons yet"}
                  </div>
                  <div
                    className="classes-progress-track"
                    role="progressbar"
                    aria-label={`Lesson progress for ${report.course.title}`}
                    aria-valuenow={report.progress.percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className="classes-progress-fill"
                      style={{ width: `${report.progress.percent}%` }}
                    />
                  </div>
                  <p className="classes-muted">
                    {report.progress.completedLessons} of {report.progress.totalLessons} lessons
                    completed
                  </p>
                  {report.scores?.quizzes && (
                    <p className="classes-muted">
                      Quiz average · {report.scores.quizzes.percent}% (best attempt per quiz)
                    </p>
                  )}
                  {report.scores?.assignments && (
                    <p className="classes-muted">
                      Graded assignment average · {report.scores.assignments.percent}%
                    </p>
                  )}
                </div>

                <div className="classes-report-block">
                  <h4>Attendance</h4>
                  <div className="classes-report-value">
                    {report.attendance.rate !== null ? `${report.attendance.rate}%` : "No marks yet"}
                  </div>
                  <p className="classes-muted" style={{ marginTop: 6 }}>
                    {report.attendance.present} present · {report.attendance.late} late ·{" "}
                    {report.attendance.absent} absent · {report.attendance.excused} excused
                  </p>
                  <p className="classes-muted">
                    {report.attendance.markedSessions} of {report.attendance.totalSessions} sessions
                    marked
                  </p>
                </div>

                <div className="classes-report-block">
                  <h4>Fee ledger (demo)</h4>
                  <div className="classes-report-value">{formatMoney(report.fees.balanceDue)}</div>
                  <p className="classes-muted" style={{ marginTop: 6 }}>
                    Balance due · {formatMoney(report.fees.totalPaid)} paid of{" "}
                    {formatMoney(report.fees.totalBilled)}
                  </p>
                  <p className="classes-muted">
                    {report.fees.recordCount} manual demo{" "}
                    {report.fees.recordCount === 1 ? "entry" : "entries"}
                  </p>
                </div>
              </div>

              {report.attendance.recent.length > 0 && (
                <ul className="classes-recent-list" aria-label="Recent attendance">
                  {report.attendance.recent.map((item) => (
                    <li key={item.sessionId} className="classes-recent-item">
                      <span>{formatIsoDate(item.date)}</span>
                      <span className="classes-muted">{item.title}</span>
                      <span
                        className={`classes-badge ${ATTENDANCE_BADGE_CLASS[item.status] ?? ""}`}
                      >
                        {attendanceLabel(item.status)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
};

ReportsSection.propTypes = {
  scope: PropTypes.oneOf(["manage", "student", "guardian"]).isRequired,
  batches: PropTypes.arrayOf(
    PropTypes.shape({
      _id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      classroom: PropTypes.string.isRequired,
    })
  ).isRequired,
  studentId: PropTypes.string,
};

export default ReportsSection;
