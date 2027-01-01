import { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import ClassCalendar from "./ClassCalendar.jsx";
import toast from "react-hot-toast";
import { api, getErrorMessage, getFieldErrors, showError } from "../../api.js";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import Field from "../../components/form/Field.jsx";
import {
  attendanceLabel,
  defaultDateIso,
  formatIsoDate,
  formatTimeRange,
  groupSessionsByDate,
  sessionStatusLabel,
} from "./classesFormat.js";

const ATTENDANCE_BADGE_CLASS = {
  present: "classes-badge-good",
  late: "classes-badge-warn",
  absent: "classes-badge-danger",
  excused: "classes-badge-navy",
};

const SESSION_BADGE_CLASS = {
  scheduled: "classes-badge-navy",
  completed: "classes-badge-good",
  cancelled: "classes-badge-danger",
};

const emptySessionForm = (batches, defaultDate) => ({
  batchId: batches[0]?._id ?? "",
  title: "",
  date: defaultDateIso(defaultDate),
  startTime: "10:00",
  endTime: "11:30",
  classroom: "",
  notes: "",
  status: "scheduled",
});

const ScheduleSection = ({ scope, batches, studentId, defaultDate }) => {
  const isManage = scope === "manage";
  const [sessions, setSessions] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [batchFilter, setBatchFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Session create / edit form state (manage only)
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState(() => emptySessionForm(batches, defaultDate));
  const [createErrors, setCreateErrors] = useState({});
  const [creating, setCreating] = useState(false);

  const [editingSession, setEditingSession] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [editErrors, setEditErrors] = useState({});
  const [savingEdit, setSavingEdit] = useState(false);

  const [deletingSession, setDeletingSession] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Attendance register panel state (manage only)
  const [attendanceSession, setAttendanceSession] = useState(null);
  const [attendanceRows, setAttendanceRows] = useState(null);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [attendanceError, setAttendanceError] = useState("");
  const [savingAttendance, setSavingAttendance] = useState(false);

  const loadSchedule = useCallback(async () => {
    if (scope === "guardian" && !studentId) {
      setSessions([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ scope });
    if (batchFilter) params.set("batchId", batchFilter);
    if (fromDate) params.set("from", fromDate);
    if (toDate) params.set("to", toDate);
    if (scope === "guardian" && studentId) params.set("studentId", studentId);

    try {
      const data = await api.get(`/api/classes/schedule?${params.toString()}`);
      setSessions(data.sessions ?? []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [scope, batchFilter, fromDate, toDate, studentId]);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  const openCreate = () => {
    setCreateForm(emptySessionForm(batches, defaultDate));
    setCreateErrors({});
    setShowCreate(true);
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    setCreating(true);
    setCreateErrors({});
    try {
      const { batchId, ...payload } = createForm;
      const { message } = await api.post(`/api/classes/batches/${batchId}/sessions`, payload);
      toast.success(message);
      setShowCreate(false);
      await loadSchedule();
    } catch (err) {
      const fields = getFieldErrors(err);
      if (Object.keys(fields).length > 0) setCreateErrors(fields);
      else showError(err);
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (session) => {
    setEditingSession(session);
    setEditForm({
      title: session.title,
      date: session.date,
      startTime: session.startTime,
      endTime: session.endTime,
      classroom: session.classroomOverride ?? "",
      notes: session.notes ?? "",
      status: session.status,
    });
    setEditErrors({});
  };

  const handleSaveEdit = async (event) => {
    event.preventDefault();
    setSavingEdit(true);
    setEditErrors({});
    try {
      const { message } = await api.put(`/api/classes/sessions/${editingSession._id}`, editForm);
      toast.success(message);
      setEditingSession(null);
      setEditForm(null);
      await loadSchedule();
    } catch (err) {
      const fields = getFieldErrors(err);
      if (Object.keys(fields).length > 0) setEditErrors(fields);
      else showError(err);
    } finally {
      setSavingEdit(false);
    }
  };

  const confirmDelete = async () => {
    if (!deletingSession) return;
    setDeleting(true);
    try {
      const { message } = await api.delete(`/api/classes/sessions/${deletingSession._id}`);
      toast.success(message);
      if (attendanceSession?._id === deletingSession._id) setAttendanceSession(null);
      if (editingSession?._id === deletingSession._id) setEditingSession(null);
      setDeletingSession(null);
      await loadSchedule();
    } catch (err) {
      showError(err);
    } finally {
      setDeleting(false);
    }
  };

  const openAttendance = async (session) => {
    setAttendanceSession(session);
    setAttendanceLoading(true);
    setAttendanceError("");
    setAttendanceRows(null);
    try {
      const data = await api.get(`/api/classes/sessions/${session._id}/attendance`);
      setAttendanceRows(
        (data.records ?? []).map((row) => ({
          student: row.student,
          status: row.status ?? "present",
          note: row.note ?? "",
        }))
      );
    } catch (err) {
      setAttendanceError(getErrorMessage(err));
    } finally {
      setAttendanceLoading(false);
    }
  };

  const updateRow = (studentIdToUpdate, patch) => {
    setAttendanceRows((prev) =>
      prev.map((row) => (row.student._id === studentIdToUpdate ? { ...row, ...patch } : row))
    );
  };

  const markAllPresent = () => {
    setAttendanceRows((prev) => prev.map((row) => ({ ...row, status: "present" })));
  };

  const saveAttendance = async () => {
    if (!attendanceSession || !attendanceRows || attendanceRows.length === 0) return;
    setSavingAttendance(true);
    try {
      const { message } = await api.put(`/api/classes/sessions/${attendanceSession._id}/attendance`, {
        entries: attendanceRows.map((row) => ({
          studentId: row.student._id,
          status: row.status,
          note: row.note,
        })),
      });
      toast.success(message);
      setAttendanceSession(null);
      await loadSchedule();
    } catch (err) {
      showError(err);
    } finally {
      setSavingAttendance(false);
    }
  };

  const selectedBatchForCreate = batches.find((b) => b._id === createForm.batchId);
  const grouped = groupSessionsByDate(sessions ?? []);

  return (
    <section aria-label="Dated schedule and attendance">
      <div className="classes-section-head">
        <h2>{isManage ? "Schedule & Attendance" : "Class Schedule"}</h2>
        {isManage && batches.length > 0 && !showCreate && (
          <button type="button" className="btn btn-sm" onClick={openCreate}>
            Schedule session
          </button>
        )}
      </div>

      {isManage && showCreate && (
        <form className="classes-panel form" onSubmit={handleCreate}>
          <h3>Schedule a dated class session</h3>
          <div className="form-row">
            <Field label="Batch" error={createErrors.batchId}>
              {(field) => (
                <select
                  {...field}
                  value={createForm.batchId}
                  onChange={(e) => setCreateForm((p) => ({ ...p, batchId: e.target.value }))}
                  required
                >
                  {batches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name} — {b.course?.title} ({b.classroom})
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Session topic / title" error={createErrors.title}>
              {(field) => (
                <input
                  {...field}
                  type="text"
                  value={createForm.title}
                  onChange={(e) => setCreateForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g. Chapter 3 Problem Solving"
                  maxLength={160}
                  required
                />
              )}
            </Field>
          </div>
          <div className="form-row">
            <Field label="Date" error={createErrors.date}>
              {(field) => (
                <input
                  {...field}
                  type="date"
                  value={createForm.date}
                  onChange={(e) => setCreateForm((p) => ({ ...p, date: e.target.value }))}
                  required
                />
              )}
            </Field>
            <Field
              label="Classroom override (optional)"
              hint={
                selectedBatchForCreate
                  ? `Leave blank to use ${selectedBatchForCreate.classroom}`
                  : undefined
              }
              error={createErrors.classroom}
            >
              {(field) => (
                <input
                  {...field}
                  type="text"
                  value={createForm.classroom}
                  onChange={(e) => setCreateForm((p) => ({ ...p, classroom: e.target.value }))}
                  placeholder={selectedBatchForCreate?.classroom ?? "Room"}
                  maxLength={120}
                />
              )}
            </Field>
          </div>
          <div className="form-row">
            <Field label="Start time" error={createErrors.startTime}>
              {(field) => (
                <input
                  {...field}
                  type="time"
                  value={createForm.startTime}
                  onChange={(e) => setCreateForm((p) => ({ ...p, startTime: e.target.value }))}
                  required
                />
              )}
            </Field>
            <Field label="End time" error={createErrors.endTime}>
              {(field) => (
                <input
                  {...field}
                  type="time"
                  value={createForm.endTime}
                  onChange={(e) => setCreateForm((p) => ({ ...p, endTime: e.target.value }))}
                  required
                />
              )}
            </Field>
          </div>
          <Field label="Notes (optional)" error={createErrors.notes}>
            {(field) => (
              <input
                {...field}
                type="text"
                value={createForm.notes}
                onChange={(e) => setCreateForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Homework, materials to bring, etc."
                maxLength={1000}
              />
            )}
          </Field>
          <div className="classes-form-actions">
            <button type="submit" className="btn btn-sm" disabled={creating}>
              {creating ? "Scheduling..." : "Save session"}
            </button>
            <button
              type="button"
              className="btn btn-plain btn-sm"
              onClick={() => setShowCreate(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {isManage && editingSession && editForm && (
        <form className="classes-panel form" onSubmit={handleSaveEdit}>
          <h3>Edit session: {editingSession.title}</h3>
          <div className="form-row">
            <Field label="Session topic / title" error={editErrors.title}>
              {(field) => (
                <input
                  {...field}
                  type="text"
                  value={editForm.title}
                  onChange={(e) => setEditForm((p) => ({ ...p, title: e.target.value }))}
                  maxLength={160}
                  required
                />
              )}
            </Field>
            <Field label="Status" error={editErrors.status}>
              {(field) => (
                <select
                  {...field}
                  value={editForm.status}
                  onChange={(e) => setEditForm((p) => ({ ...p, status: e.target.value }))}
                >
                  <option value="scheduled">Scheduled</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              )}
            </Field>
          </div>
          <div className="form-row">
            <Field label="Date" error={editErrors.date}>
              {(field) => (
                <input
                  {...field}
                  type="date"
                  value={editForm.date}
                  onChange={(e) => setEditForm((p) => ({ ...p, date: e.target.value }))}
                  required
                />
              )}
            </Field>
            <Field label="Classroom override (optional)" error={editErrors.classroom}>
              {(field) => (
                <input
                  {...field}
                  type="text"
                  value={editForm.classroom}
                  onChange={(e) => setEditForm((p) => ({ ...p, classroom: e.target.value }))}
                  placeholder={editingSession.batch?.classroom ?? "Default room"}
                  maxLength={120}
                />
              )}
            </Field>
          </div>
          <div className="form-row">
            <Field label="Start time" error={editErrors.startTime}>
              {(field) => (
                <input
                  {...field}
                  type="time"
                  value={editForm.startTime}
                  onChange={(e) => setEditForm((p) => ({ ...p, startTime: e.target.value }))}
                  required
                />
              )}
            </Field>
            <Field label="End time" error={editErrors.endTime}>
              {(field) => (
                <input
                  {...field}
                  type="time"
                  value={editForm.endTime}
                  onChange={(e) => setEditForm((p) => ({ ...p, endTime: e.target.value }))}
                  required
                />
              )}
            </Field>
          </div>
          <Field label="Notes (optional)" error={editErrors.notes}>
            {(field) => (
              <input
                {...field}
                type="text"
                value={editForm.notes}
                onChange={(e) => setEditForm((p) => ({ ...p, notes: e.target.value }))}
                maxLength={1000}
              />
            )}
          </Field>
          <div className="classes-form-actions">
            <button type="submit" className="btn btn-sm" disabled={savingEdit}>
              {savingEdit ? "Saving..." : "Update session"}
            </button>
            <button
              type="button"
              className="btn btn-plain btn-sm"
              onClick={() => {
                setEditingSession(null);
                setEditForm(null);
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {isManage && attendanceSession && (
        <div
          className="classes-panel"
          role="region"
          aria-label={`Attendance for ${attendanceSession.title}`}
        >
          <div className="classes-section-head">
            <h3>
              Attendance: {attendanceSession.title} ({formatIsoDate(attendanceSession.date)})
            </h3>
            {attendanceRows && attendanceRows.length > 0 && (
              <button type="button" className="btn btn-plain btn-sm" onClick={markAllPresent}>
                Mark all present
              </button>
            )}
          </div>
          {attendanceLoading ? (
            <p role="status" className="classes-empty">
              Loading attendance sheet...
            </p>
          ) : attendanceError ? (
            <p role="alert" className="form-error">
              {attendanceError}
            </p>
          ) : attendanceRows && attendanceRows.length === 0 ? (
            <p className="classes-empty">
              No enrolled students are assigned to this batch yet. Add students in Batches &amp;
              Roster first.
            </p>
          ) : (
            <div className="classes-table-wrap">
              <table className="classes-table">
                <thead>
                  <tr>
                    <th scope="col">Student</th>
                    <th scope="col">Status</th>
                    <th scope="col">Note</th>
                  </tr>
                </thead>
                <tbody>
                  {(attendanceRows ?? []).map((row) => (
                    <tr key={row.student._id}>
                      <th scope="row">
                        <div>{row.student.name}</div>
                        <div className="classes-muted">{row.student.email}</div>
                      </th>
                      <td>
                        <select
                          aria-label={`Attendance status for ${row.student.name}`}
                          value={row.status}
                          onChange={(e) => updateRow(row.student._id, { status: e.target.value })}
                        >
                          <option value="present">Present</option>
                          <option value="late">Late</option>
                          <option value="absent">Absent</option>
                          <option value="excused">Excused</option>
                        </select>
                      </td>
                      <td>
                        <input
                          type="text"
                          aria-label={`Attendance note for ${row.student.name}`}
                          value={row.note}
                          onChange={(e) => updateRow(row.student._id, { note: e.target.value })}
                          placeholder="Optional note"
                          maxLength={300}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="classes-form-actions" style={{ marginTop: 18 }}>
            {attendanceRows && attendanceRows.length > 0 && (
              <button
                type="button"
                className="btn btn-sm"
                disabled={savingAttendance}
                onClick={saveAttendance}
              >
                {savingAttendance ? "Saving..." : "Save attendance"}
              </button>
            )}
            <button
              type="button"
              className="btn btn-plain btn-sm"
              onClick={() => setAttendanceSession(null)}
            >
              Close
            </button>
          </div>
        </div>
      )}

      {batches.length > 0 && (
        <div className="classes-toolbar">
          {batches.length > 1 && (
            <div className="classes-filter-field">
              <label htmlFor={`schedule-batch-${scope}`}>Batch</label>
              <select
                id={`schedule-batch-${scope}`}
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
          )}
          <div className="classes-filter-field">
            <label htmlFor={`schedule-from-${scope}`}>From date</label>
            <input
              id={`schedule-from-${scope}`}
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </div>
          <div className="classes-filter-field">
            <label htmlFor={`schedule-to-${scope}`}>To date</label>
            <input
              id={`schedule-to-${scope}`}
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>
          {(batchFilter || fromDate || toDate) && (
            <button
              type="button"
              className="btn btn-plain btn-sm"
              onClick={() => {
                setBatchFilter("");
                setFromDate("");
                setToDate("");
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {!error && !loading && grouped.length > 0 && <ClassCalendar days={grouped} />}
      {error ? (
        <div role="alert">
          <p>Could not load the class schedule. {error}</p>
          <button type="button" className="btn btn-sm" onClick={loadSchedule}>
            Try again
          </button>
        </div>
      ) : loading ? (
        <p role="status" className="classes-empty">
          Loading schedule...
        </p>
      ) : grouped.length === 0 ? (
        <p className="classes-empty">
          {isManage
            ? "No class sessions scheduled yet."
            : "No class sessions are scheduled for these batches yet."}
        </p>
      ) : (
        grouped.map(({ date, sessions: daySessions }) => (
          <div key={date} className="classes-date-group">
            <h3 id={"sessions-" + date} tabIndex={-1} className="classes-date-heading">{formatIsoDate(date)}</h3>
            <div className="classes-session-list">
              {daySessions.map((session) => (
                <article key={session._id} className="classes-session-row">
                  <div className="classes-session-time">
                    {formatTimeRange(session.startTime, session.endTime)}
                  </div>
                  <div className="classes-session-main">
                    <h4>{session.title}</h4>
                    <div className="classes-card-meta">
                      <span className="classes-badge classes-badge-navy">{session.classroom}</span>
                      <span>
                        {session.batch?.name} · {session.course?.title}
                      </span>
                      <span
                        className={`classes-badge ${SESSION_BADGE_CLASS[session.status] ?? ""}`}
                      >
                        {sessionStatusLabel(session.status)}
                      </span>
                    </div>
                    {session.notes && (
                      <p className="classes-muted" style={{ marginTop: 6 }}>
                        {session.notes}
                      </p>
                    )}
                    {!isManage && (
                      <div className="classes-card-meta" style={{ marginTop: 8 }}>
                        <span
                          className={`classes-badge ${
                            ATTENDANCE_BADGE_CLASS[session.attendance?.status] ??
                            "classes-badge-muted"
                          }`}
                        >
                          Attendance: {attendanceLabel(session.attendance?.status)}
                        </span>
                        {session.attendance?.note && (
                          <span className="classes-muted">{session.attendance.note}</span>
                        )}
                      </div>
                    )}
                    {isManage && session.attendanceSummary && (
                      <p className="classes-muted" style={{ marginTop: 6 }}>
                        Attendance marked: {session.attendanceSummary.marked} /{" "}
                        {session.memberCount ?? 0}
                        {session.attendanceSummary.marked > 0
                          ? ` (${session.attendanceSummary.present} present, ${session.attendanceSummary.late} late, ${session.attendanceSummary.absent} absent, ${session.attendanceSummary.excused} excused)`
                          : ""}
                      </p>
                    )}
                  </div>
                  {isManage && (
                    <div className="classes-session-actions">
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => openAttendance(session)}
                      >
                        Attendance
                      </button>
                      <button
                        type="button"
                        className="btn btn-plain btn-sm"
                        onClick={() => startEdit(session)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => setDeletingSession(session)}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </div>
        ))
      )}

      <ConfirmDialog
        open={deletingSession !== null}
        title={deletingSession ? `Delete "${deletingSession.title}"?` : ""}
        confirmLabel="Delete session"
        danger
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeletingSession(null)}
      >
        <p>This permanently deletes the class session and any attendance marked for it.</p>
      </ConfirmDialog>
    </section>
  );
};

ScheduleSection.propTypes = {
  scope: PropTypes.oneOf(["manage", "student", "guardian"]).isRequired,
  batches: PropTypes.arrayOf(
    PropTypes.shape({
      _id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      classroom: PropTypes.string.isRequired,
      course: PropTypes.shape({
        _id: PropTypes.string.isRequired,
        title: PropTypes.string.isRequired,
      }),
    })
  ).isRequired,
  studentId: PropTypes.string,
  defaultDate: PropTypes.string,
};

export default ScheduleSection;
