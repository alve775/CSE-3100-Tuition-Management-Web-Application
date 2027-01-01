import { useState } from "react";
import PropTypes from "prop-types";
import toast from "react-hot-toast";
import { api, getErrorMessage, getFieldErrors, showError } from "../../api.js";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import Field from "../../components/form/Field.jsx";
import { countLabel } from "./classesFormat.js";

const emptyCreateForm = (courses) => ({
  courseId: courses[0]?._id ?? "",
  name: "",
  classroom: "",
  description: "",
});

const BatchManager = ({ courses, batches, onChanged }) => {
  const [courseFilter, setCourseFilter] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState(() => emptyCreateForm(courses));
  const [createErrors, setCreateErrors] = useState({});
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ name: "", classroom: "", description: "" });
  const [editErrors, setEditErrors] = useState({});
  const [savingEdit, setSavingEdit] = useState(false);

  const [rosterBatch, setRosterBatch] = useState(null);
  const [enrolledStudents, setEnrolledStudents] = useState(null);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [rosterError, setRosterError] = useState("");
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [savingRoster, setSavingRoster] = useState(false);

  const [deletingBatch, setDeletingBatch] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const filteredBatches = courseFilter
    ? batches.filter((batch) => batch.course?._id === courseFilter)
    : batches;

  const openCreateForm = () => {
    setCreateForm(emptyCreateForm(courses));
    setCreateErrors({});
    setShowCreate(true);
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    setCreating(true);
    setCreateErrors({});
    try {
      const { message } = await api.post("/api/classes/batches", createForm);
      toast.success(message);
      setShowCreate(false);
      await onChanged();
    } catch (error) {
      const fields = getFieldErrors(error);
      if (Object.keys(fields).length > 0) setCreateErrors(fields);
      else showError(error);
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (batch) => {
    setEditingId(batch._id);
    setEditForm({
      name: batch.name,
      classroom: batch.classroom,
      description: batch.description ?? "",
    });
    setEditErrors({});
  };

  const handleSaveEdit = async (event) => {
    event.preventDefault();
    setSavingEdit(true);
    setEditErrors({});
    try {
      const { message } = await api.put(`/api/classes/batches/${editingId}`, editForm);
      toast.success(message);
      setEditingId(null);
      await onChanged();
    } catch (error) {
      const fields = getFieldErrors(error);
      if (Object.keys(fields).length > 0) setEditErrors(fields);
      else showError(error);
    } finally {
      setSavingEdit(false);
    }
  };

  const openRoster = async (batch) => {
    setRosterBatch(batch);
    setSelectedIds(new Set((batch.members ?? []).map((m) => m._id)));
    setRosterLoading(true);
    setRosterError("");
    setEnrolledStudents(null);
    try {
      const { students } = await api.get(`/api/classes/courses/${batch.course._id}/students`);
      setEnrolledStudents(students);
    } catch (error) {
      setRosterError(getErrorMessage(error));
    } finally {
      setRosterLoading(false);
    }
  };

  const toggleMember = (studentId) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  };

  const saveRoster = async () => {
    if (!rosterBatch) return;
    setSavingRoster(true);
    try {
      const { message } = await api.put(`/api/classes/batches/${rosterBatch._id}/members`, {
        studentIds: [...selectedIds],
      });
      toast.success(message);
      setRosterBatch(null);
      await onChanged();
    } catch (error) {
      showError(error);
    } finally {
      setSavingRoster(false);
    }
  };

  const confirmDelete = async () => {
    if (!deletingBatch) return;
    setDeleting(true);
    try {
      const { message } = await api.delete(`/api/classes/batches/${deletingBatch._id}`);
      toast.success(message);
      if (rosterBatch?._id === deletingBatch._id) setRosterBatch(null);
      if (editingId === deletingBatch._id) setEditingId(null);
      setDeletingBatch(null);
      await onChanged();
    } catch (error) {
      showError(error);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section aria-label="Batches and classrooms">
      <div className="classes-section-head">
        <h2>Batches &amp; Classrooms</h2>
        {courses.length > 0 && !showCreate && (
          <button type="button" className="btn btn-sm" onClick={openCreateForm}>
            New batch
          </button>
        )}
      </div>

      {courses.length === 0 ? (
        <p className="classes-empty">
          You have no courses to attach batches to yet. Add a course from the Teach page first.
        </p>
      ) : (
        <>
          {showCreate && (
            <form className="classes-panel form" onSubmit={handleCreate}>
              <h3>Create a batch</h3>
              <div className="form-row">
                <Field label="Course" error={createErrors.courseId}>
                  {(field) => (
                    <select
                      {...field}
                      value={createForm.courseId}
                      onChange={(e) =>
                        setCreateForm((prev) => ({ ...prev, courseId: e.target.value }))
                      }
                      required
                    >
                      {courses.map((course) => (
                        <option key={course._id} value={course._id}>
                          {course.title}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
                <Field label="Batch name" error={createErrors.name}>
                  {(field) => (
                    <input
                      {...field}
                      type="text"
                      value={createForm.name}
                      onChange={(e) => setCreateForm((prev) => ({ ...prev, name: e.target.value }))}
                      placeholder="e.g. Morning Batch A"
                      maxLength={120}
                      required
                    />
                  )}
                </Field>
              </div>
              <div className="form-row">
                <Field label="Classroom name" error={createErrors.classroom}>
                  {(field) => (
                    <input
                      {...field}
                      type="text"
                      value={createForm.classroom}
                      onChange={(e) =>
                        setCreateForm((prev) => ({ ...prev, classroom: e.target.value }))
                      }
                      placeholder="e.g. Room 204 or Science Lab"
                      maxLength={120}
                      required
                    />
                  )}
                </Field>
                <Field label="Notes (optional)" error={createErrors.description}>
                  {(field) => (
                    <input
                      {...field}
                      type="text"
                      value={createForm.description}
                      onChange={(e) =>
                        setCreateForm((prev) => ({ ...prev, description: e.target.value }))
                      }
                      placeholder="Days, level, or room notes"
                      maxLength={500}
                    />
                  )}
                </Field>
              </div>
              <div className="classes-form-actions">
                <button type="submit" className="btn btn-sm" disabled={creating}>
                  {creating ? "Creating..." : "Create batch"}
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

          {courses.length > 1 && (
            <div className="classes-toolbar">
              <div className="classes-filter-field">
                <label htmlFor="batch-course-filter">Filter by course</label>
                <select
                  id="batch-course-filter"
                  value={courseFilter}
                  onChange={(e) => setCourseFilter(e.target.value)}
                >
                  <option value="">All courses</option>
                  {courses.map((course) => (
                    <option key={course._id} value={course._id}>
                      {course.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {rosterBatch && (
            <div className="classes-panel" role="region" aria-label={`Roster for ${rosterBatch.name}`}>
              <h3>
                Enrolled students for {rosterBatch.name} ({rosterBatch.course?.title})
              </h3>
              <p className="classes-muted">
                Only students currently enrolled in this course can be assigned to the batch.
              </p>
              {rosterLoading ? (
                <p role="status" className="classes-empty">
                  Loading enrolled students...
                </p>
              ) : rosterError ? (
                <p role="alert" className="form-error">
                  {rosterError}
                </p>
              ) : enrolledStudents && enrolledStudents.length === 0 ? (
                <p className="classes-empty">No students are enrolled in this course yet.</p>
              ) : (
                <ul className="classes-roster-list">
                  {(enrolledStudents ?? []).map((student) => (
                    <li key={student._id} className="classes-roster-item">
                      <input
                        id={`roster-${student._id}`}
                        type="checkbox"
                        checked={selectedIds.has(student._id)}
                        onChange={() => toggleMember(student._id)}
                      />
                      <label htmlFor={`roster-${student._id}`}>
                        <span>{student.name}</span>
                        <span className="classes-muted">{student.email}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
              <div className="classes-form-actions">
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={savingRoster || rosterLoading || Boolean(rosterError)}
                  onClick={saveRoster}
                >
                  {savingRoster ? "Saving..." : "Save roster"}
                </button>
                <button
                  type="button"
                  className="btn btn-plain btn-sm"
                  onClick={() => setRosterBatch(null)}
                >
                  Close
                </button>
              </div>
            </div>
          )}

          {filteredBatches.length === 0 ? (
            <p className="classes-empty">
              No batches created yet. Use &ldquo;New batch&rdquo; to attach a batch and classroom
              to one of your courses.
            </p>
          ) : (
            <div className="classes-card-grid">
              {filteredBatches.map((batch) =>
                editingId === batch._id ? (
                  <form key={batch._id} className="classes-card form" onSubmit={handleSaveEdit}>
                    <h3>Edit batch</h3>
                    <Field label="Batch name" error={editErrors.name}>
                      {(field) => (
                        <input
                          {...field}
                          type="text"
                          value={editForm.name}
                          onChange={(e) =>
                            setEditForm((prev) => ({ ...prev, name: e.target.value }))
                          }
                          maxLength={120}
                          required
                        />
                      )}
                    </Field>
                    <Field label="Classroom name" error={editErrors.classroom}>
                      {(field) => (
                        <input
                          {...field}
                          type="text"
                          value={editForm.classroom}
                          onChange={(e) =>
                            setEditForm((prev) => ({ ...prev, classroom: e.target.value }))
                          }
                          maxLength={120}
                          required
                        />
                      )}
                    </Field>
                    <Field label="Notes (optional)" error={editErrors.description}>
                      {(field) => (
                        <input
                          {...field}
                          type="text"
                          value={editForm.description}
                          onChange={(e) =>
                            setEditForm((prev) => ({ ...prev, description: e.target.value }))
                          }
                          maxLength={500}
                        />
                      )}
                    </Field>
                    <div className="classes-form-actions">
                      <button type="submit" className="btn btn-sm" disabled={savingEdit}>
                        {savingEdit ? "Saving..." : "Save"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-plain btn-sm"
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <article key={batch._id} className="classes-card">
                    <div className="classes-card-meta">
                      <span className="classes-badge classes-badge-navy">{batch.classroom}</span>
                      <span>{batch.course?.title}</span>
                    </div>
                    <h3>{batch.name}</h3>
                    {batch.description && <p className="classes-muted">{batch.description}</p>}
                    <p className="classes-card-meta">
                      <span>{countLabel(batch.memberCount, "student", "students")}</span>
                      <span>{countLabel(batch.sessionCount ?? 0, "session", "sessions")}</span>
                    </p>
                    <div className="classes-card-actions">
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => openRoster(batch)}
                      >
                        Manage roster
                      </button>
                      <button
                        type="button"
                        className="btn btn-plain btn-sm"
                        onClick={() => startEdit(batch)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => setDeletingBatch(batch)}
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                )
              )}
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={deletingBatch !== null}
        title={deletingBatch ? `Delete ${deletingBatch.name}?` : ""}
        confirmLabel="Delete batch"
        danger
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeletingBatch(null)}
      >
        <p>
          This removes the batch along with its scheduled sessions, attendance records, and demo
          fee entries. Enrolled students remain enrolled in the course.
        </p>
      </ConfirmDialog>
    </section>
  );
};

BatchManager.propTypes = {
  courses: PropTypes.arrayOf(
    PropTypes.shape({
      _id: PropTypes.string.isRequired,
      title: PropTypes.string.isRequired,
    })
  ).isRequired,
  batches: PropTypes.arrayOf(
    PropTypes.shape({
      _id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      classroom: PropTypes.string.isRequired,
      description: PropTypes.string,
      memberCount: PropTypes.number.isRequired,
      sessionCount: PropTypes.number,
      members: PropTypes.arrayOf(
        PropTypes.shape({
          _id: PropTypes.string.isRequired,
          name: PropTypes.string.isRequired,
          email: PropTypes.string.isRequired,
        })
      ),
      course: PropTypes.shape({
        _id: PropTypes.string.isRequired,
        title: PropTypes.string.isRequired,
      }),
    })
  ).isRequired,
  onChanged: PropTypes.func.isRequired,
};

export default BatchManager;
